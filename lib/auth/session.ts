'use client'

import { useEffect, useSyncExternalStore } from 'react'

const STORAGE_KEY = 'tvea-auth-session-v1'

export interface AuthSession {
  accessToken: string
  tokenType: string
}

export interface JwtUser {
  id: string
  username: string
  email: string
}

interface SessionState {
  session: AuthSession | null
  hydrated: boolean
}

const SERVER_STATE: SessionState = {
  session: null,
  hydrated: false,
}

let state: SessionState = SERVER_STATE
const listeners = new Set<() => void>()
let didHydrate = false

function emit() {
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function setState(next: SessionState) {
  state = next
  emit()
}

function persist(session: AuthSession | null) {
  if (typeof window === 'undefined') return
  try {
    if (!session) {
      window.localStorage.removeItem(STORAGE_KEY)
      return
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
  } catch {
    /* ignore quota errors */
  }
}

function decodeJwtPayload(accessToken: string): Record<string, unknown> | null {
  if (typeof window === 'undefined') return null
  const parts = accessToken.split('.')
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) return null
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=')
    const binary = window.atob(padded)
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0))
    const payload = JSON.parse(new TextDecoder().decode(bytes)) as unknown
    if (!payload || typeof payload !== 'object') return null
    return payload as Record<string, unknown>
  } catch {
    return null
  }
}

/** Spring access token: three-part JWT with subject and an unexpired exp. Signature is verified by the API. */
export function isValidAccessToken(accessToken: string | null | undefined): boolean {
  if (!accessToken) return false
  const payload = decodeJwtPayload(accessToken)
  if (!payload) return false
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) return false
  if (typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) return false
  return payload.exp * 1000 > Date.now()
}

function readStoredSession(): AuthSession | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AuthSession>
    if (!isValidAccessToken(parsed.accessToken)) return null
    return {
      accessToken: parsed.accessToken as string,
      tokenType: parsed.tokenType || 'Bearer',
    }
  } catch {
    return null
  }
}

export function hydrateAuthSession() {
  if (didHydrate) return
  didHydrate = true
  const session = readStoredSession()
  if (!session) persist(null)
  setState({ session, hydrated: true })
}

export function saveAuthSession(accessToken: string, tokenType: string) {
  if (!isValidAccessToken(accessToken)) {
    clearAuthSession()
    return
  }
  const session: AuthSession = {
    accessToken,
    tokenType: tokenType || 'Bearer',
  }
  persist(session)
  setState({ session, hydrated: true })
}

export function clearAuthSession() {
  persist(null)
  setState({ session: null, hydrated: true })
}

export function getAccessToken(): string | null {
  return state.session?.accessToken ?? null
}

/** Returns `Bearer <accessToken>` for authenticated API requests. */
export function getAuthorizationHeader(): string | null {
  if (!state.session?.accessToken) return null
  const type = state.session.tokenType || 'Bearer'
  return `${type} ${state.session.accessToken}`
}

export function getJwtUser(accessToken: string | null | undefined): JwtUser | null {
  if (!accessToken || !isValidAccessToken(accessToken)) return null
  const payload = decodeJwtPayload(accessToken)
  if (!payload || typeof payload.sub !== 'string') return null
  return {
    id: payload.sub,
    username: typeof payload.username === 'string' ? payload.username : '',
    email: typeof payload.email === 'string' ? payload.email : '',
  }
}

function getSnapshot() {
  return state
}

function getServerSnapshot() {
  return SERVER_STATE
}

export function useAuthSession() {
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  useEffect(() => {
    hydrateAuthSession()
  }, [])
  return snapshot
}
