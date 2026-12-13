import type { ReactNode } from 'react'
import { QueueWeightsProvider } from '../components/queue/QueueWeightsProvider'

type Props = {
  children: ReactNode
}

/** Public edition entry. Renders the shared app directly. */
export function EditionShell({ children }: Props) {
  return <QueueWeightsProvider userId={null}>{children}</QueueWeightsProvider>
}
