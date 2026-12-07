import { createContext, useContext, useState, type ReactNode } from 'react'

export type Role = 'CITIZEN' | 'ADMIN'
export type User = {
  name: string
  email: string
  role: Role
  phone?: string
  createdAt?: string
}

export type MockAccount = {
  name: string
  email: string
  password: string
  role: Role
  phone?: string
}

export const MOCK_ACCOUNTS: readonly MockAccount[] = [
  {
    name: 'Rizky Pratama',
    email: 'warga@lokara.id',
    password: 'warga123',
    role: 'CITIZEN',
    phone: '0812-4500-1122',
  },
  {
    name: 'Operator Kota Palu',
    email: 'admin@lokara.id',
    password: 'admin123',
    role: 'ADMIN',
    phone: '0451-400112',
  },
] as const

type Ctx = {
  user: User | null
  signIn: (u: User) => void
  loginWithCredentials: (email: string, password: string) => { ok: true; user: User } | { ok: false; error: string }
  registerAccount: (input: { name: string; email: string; password: string }) => { ok: true; user: User } | { ok: false; error: string }
  updateProfile: (patch: Partial<Pick<User, 'name' | 'phone'>>) => void
  signOut: () => void
}

const AuthCtx = createContext<Ctx>({
  user: null,
  signIn: () => {},
  loginWithCredentials: () => ({ ok: false, error: 'Autentikasi belum siap.' }),
  registerAccount: () => ({ ok: false, error: 'Registrasi belum siap.' }),
  updateProfile: () => {},
  signOut: () => {},
})

const SESSION_KEY = 'lokara.user.v1'
const MOCK_USERS_KEY = 'lokara.mock.users.v1'

function loadMockDirectory(): MockAccount[] {
  try {
    const raw = localStorage.getItem(MOCK_USERS_KEY)
    const custom = raw ? (JSON.parse(raw) as MockAccount[]) : []
    const emails = new Set(MOCK_ACCOUNTS.map((a) => a.email.toLowerCase()))
    return [...MOCK_ACCOUNTS, ...custom.filter((c) => c?.email && !emails.has(c.email.toLowerCase()))]
  } catch {
    return [...MOCK_ACCOUNTS]
  }
}

function saveCustomMockUser(acc: MockAccount) {
  try {
    const raw = localStorage.getItem(MOCK_USERS_KEY)
    const custom = raw ? (JSON.parse(raw) as MockAccount[]) : []
    localStorage.setItem(MOCK_USERS_KEY, JSON.stringify([...custom, acc]))
  } catch {
    /* penyimpanan penuh atau diblokir */
  }
}

function normalizeUser(raw: unknown): User | null {
  if (!raw || typeof raw !== 'object') return null
  const obj = raw as Record<string, unknown>
  const email = typeof obj.email === 'string' ? obj.email.trim() : ''
  if (!email) return null
  const rawName = typeof obj.name === 'string' ? obj.name.trim() : ''
  const name = rawName || email.split('@')[0] || 'Warga'
  const role: Role = obj.role === 'ADMIN' ? 'ADMIN' : 'CITIZEN'
  const phone = typeof obj.phone === 'string' && obj.phone.trim() ? obj.phone.trim() : undefined
  const createdAt = typeof obj.createdAt === 'string' ? obj.createdAt : new Date().toISOString()
  return { name, email, role, phone, createdAt }
}

// Autentikasi mock lokal dengan pemisahan peran CITIZEN dan ADMIN (PRD FR-01).
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SESSION_KEY) ?? 'null')
      return normalizeUser(parsed)
    } catch {
      return null
    }
  })

  const persist = (next: User | null) => {
    setUser(next)
    try {
      if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      /* penyimpanan penuh atau diblokir */
    }
  }

  const signIn = (u: User) => {
    const clean = normalizeUser({
      ...u,
      createdAt: u.createdAt ?? new Date().toISOString(),
    })
    persist(clean)
  }

  const loginWithCredentials = (
    email: string,
    password: string,
  ): { ok: true; user: User } | { ok: false; error: string } => {
    const needle = email.trim().toLowerCase()
    const match = loadMockDirectory().find((a) => a.email.toLowerCase() === needle)
    if (!match) {
      return {
        ok: false,
        error: 'Akun tidak ditemukan. Gunakan warga@lokara.id, admin@lokara.id, atau daftar akun baru.',
      }
    }
    if (match.password !== password) {
      return { ok: false, error: 'Kata sandi belum sesuai dengan akun mock tersebut.' }
    }
    const logged: User = {
      name: match.name,
      email: match.email,
      role: match.role,
      phone: match.phone,
      createdAt: new Date().toISOString(),
    }
    persist(logged)
    return { ok: true, user: logged }
  }

  const registerAccount = ({
    name,
    email,
    password,
  }: {
    name: string
    email: string
    password: string
  }): { ok: true; user: User } | { ok: false; error: string } => {
    const needle = email.trim().toLowerCase()
    const exists = loadMockDirectory().some((a) => a.email.toLowerCase() === needle)
    if (exists) {
      return { ok: false, error: 'Email tersebut sudah terdaftar pada daftar akun mock. Silakan masuk.' }
    }
    const created: MockAccount = {
      name: name.trim(),
      email: needle,
      password,
      role: 'CITIZEN',
    }
    saveCustomMockUser(created)
    const logged: User = {
      name: created.name,
      email: created.email,
      role: 'CITIZEN',
      createdAt: new Date().toISOString(),
    }
    persist(logged)
    return { ok: true, user: logged }
  }

  const updateProfile = (patch: Partial<Pick<User, 'name' | 'phone'>>) => {
    setUser((prev) => {
      if (!prev) return null
      const next = normalizeUser({ ...prev, ...patch })
      try {
        if (next) localStorage.setItem(SESSION_KEY, JSON.stringify(next))
      } catch {
        /* abaikan */
      }
      return next
    })
  }

  const signOut = () => persist(null)

  return (
    <AuthCtx.Provider
      value={{ user, signIn, loginWithCredentials, registerAccount, updateProfile, signOut }}
    >
      {children}
    </AuthCtx.Provider>
  )
}

export const useAuth = () => useContext(AuthCtx)
