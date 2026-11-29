import { createContext, useContext } from 'react'

export type AdminSessionValue = {
  email: string
  userId: string
  signOut: () => Promise<void>
}

export const AdminSessionContext = createContext<AdminSessionValue | null>(
  null,
)

export function useAdminSession(): AdminSessionValue {
  const value = useContext(AdminSessionContext)
  if (!value) {
    throw new Error('useAdminSession must be used inside AdminAuthGate')
  }
  return value
}
