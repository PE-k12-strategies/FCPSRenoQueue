import type { ReactNode } from 'react'

type Props = {
  children: ReactNode
}

/** Public edition entry. Renders the shared app directly. */
export function EditionShell({ children }: Props) {
  return <>{children}</>
}
