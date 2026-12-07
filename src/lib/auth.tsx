import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import { ApiError, apiFetch, getToken, setToken } from './api'

export type Role = 'CITIZEN' | 'ADMIN'
export type User = {
  id: string
  name: string
  email: string
  role: Role
  phone?: string
  createdAt?: string
}

type BackendUser = {
  id: string
  name: string
  email: string
  role: Role
  phone?: string | null
  created_at?: string
}

type AuthResult = { ok: true; user: User } | { ok: false; error: string }

type Ctx = {
  user: User | null
  ready: boolean
  loginWithCredentials: (email: string, password: string) => Promise<AuthResult>
  registerAccount: (input: { name: string; email: string; password: string; phone?: string }) => Promise<AuthResult>
  updateProfile: (patch: { name?: string; phone?: string; currentPassword?: string; newPassword?: string }) => Promise<AuthResult>
  signOut: () => Promise<void>
}

const AuthCtx = createContext<Ctx>({
  user: null,
  ready: false,
  loginWithCredentials: async () => ({ ok: false, error: 'Autentikasi belum siap.' }),
  registerAccount: async () => ({ ok: false, error: 'Registrasi belum siap.' }),
  updateProfile: async () => ({ ok: false, error: 'Profil belum siap.' }),
  signOut: async () => {},
})

const SESSION_KEY = 'lokara.user.v1'

function mapUser(raw: BackendUser): User {
  return {
    id: raw.id,
    name: raw.name,
    email: raw.email,
    role: raw.role === 'ADMIN' ? 'ADMIN' : 'CITIZEN',
    phone: raw.phone ?? undefined,
    createdAt: raw.created_at,
  }
}

function readCachedUser(): User | null {
  try {
    if (!getToken()) return null
    const raw = localStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as User
    return parsed?.id && parsed?.email ? parsed : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(readCachedUser)
  const [ready, setReady] = useState<boolean>(() => !getToken())

  const persist = (next: User | null, token?: string | null) => {
    if (token !== undefined) setToken(token)
    setUser(next)
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      /* storage unavailable */
    }
  }

  useEffect(() => {
    const token = getToken()
    if (!token) {
      setReady(true)
      return
    }
    let active = true
    apiFetch<{ user: BackendUser }>('/api/auth/me')
      .then((res) => {
        if (active) persist(mapUser(res.user))
      })
      .catch((err) => {
        if (active && err instanceof ApiError && err.status === 401) {
          persist(null, null)
        }
      })
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [])

  const loginWithCredentials = async (email: string, password: string): Promise<AuthResult> => {
    try {
      const res = await apiFetch<{ token: string; user: BackendUser }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      })
      const mapped = mapUser(res.user)
      persist(mapped, res.token)
      return { ok: true, user: mapped }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal masuk ke sistem.'
      return { ok: false, error: message }
    }
  }

  const registerAccount = async ({
    name,
    email,
    password,
    phone,
  }: {
    name: string
    email: string
    password: string
    phone?: string
  }): Promise<AuthResult> => {
    try {
      const res = await apiFetch<{ token: string; user: BackendUser }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password, phone: phone?.trim() || undefined }),
      })
      const mapped = mapUser(res.user)
      persist(mapped, res.token)
      return { ok: true, user: mapped }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal mendaftarkan akun.'
      return { ok: false, error: message }
    }
  }

  const updateProfile = async (patch: {
    name?: string
    phone?: string
    currentPassword?: string
    newPassword?: string
  }): Promise<AuthResult> => {
    try {
      const res = await apiFetch<{ user: BackendUser }>('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify({
          name: patch.name,
          phone: patch.phone ?? '',
          current_password: patch.currentPassword,
          new_password: patch.newPassword,
        }),
      })
      const mapped = mapUser(res.user)
      persist(mapped)
      return { ok: true, user: mapped }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Gagal memperbarui profil.'
      return { ok: false, error: message }
    }
  }

  const signOut = async () => {
    try {
      if (getToken()) {
        await apiFetch('/api/auth/logout', { method: 'POST' })
      }
    } catch {
      /* clear local session even if token already expired */
    } finally {
      persist(null, null)
    }
  }

  return (
    <AuthCtx.Provider
      value={{ user, ready, loginWithCredentials, registerAccount, updateProfile, signOut }}
    >
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
