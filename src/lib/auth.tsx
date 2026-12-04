import { createContext, useContext, useState, type ReactNode } from 'react'

export type Role = 'CITIZEN' | 'ADMIN'
export type User = { name: string; email: string; role: Role }
type Ctx = { user: User | null; signIn: (u: User) => void; signOut: () => void }
const AuthCtx = createContext<Ctx>({ user: null, signIn: () => {}, signOut: () => {} })
const KEY = 'lokara.user.v1'

// Mode demo: sesi hanya disimpan di browser. Ganti dengan Supabase Auth saat backend siap.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(() => {
    try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') } catch { return null }
  })
  const signIn = (u: User) => { setUser(u); try { localStorage.setItem(KEY, JSON.stringify(u)) } catch { /* abaikan */ } }
  const signOut = () => { setUser(null); try { localStorage.removeItem(KEY) } catch { /* abaikan */ } }
  return <AuthCtx.Provider value={{ user, signIn, signOut }}>{children}</AuthCtx.Provider>
}
export const useAuth = () => useContext(AuthCtx)
