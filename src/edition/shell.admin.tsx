import type { ReactNode } from 'react'
import { AdminAuthGate } from '../components/auth/AdminAuthGate'

type Props = {
  children: ReactNode
}

/** Admin edition entry. The public build never loads this file. */
export function EditionShell({ children }: Props) {
  return <AdminAuthGate>{children}</AdminAuthGate>
}
