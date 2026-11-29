import type { EditionShell as AdminShell } from './shell.admin'
import type { EditionShell as PublicShell } from './shell.public'
import type {
  AccountMenu as AdminAccountMenu,
  DraftNote as AdminDraftNote,
  QueueMetricEditor as AdminQueueMetricEditor,
} from './sidebar.admin'
import type {
  AccountMenu as PublicAccountMenu,
  DraftNote as PublicDraftNote,
  QueueMetricEditor as PublicQueueMetricEditor,
} from './sidebar.public'

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false

type Expect<T extends true> = T

type PropsOf<T> = T extends (props: infer P) => unknown ? P : never

/**
 * Both edition files must accept the same props.
 * Shared screens import `@edition/shell` and `@edition/sidebar` once;
 * a prop added to only one edition fails this check.
 */
export type EditionParity = [
  Expect<Equal<PropsOf<typeof AdminShell>, PropsOf<typeof PublicShell>>>,
  Expect<
    Equal<PropsOf<typeof AdminAccountMenu>, PropsOf<typeof PublicAccountMenu>>
  >,
  Expect<
    Equal<PropsOf<typeof AdminDraftNote>, PropsOf<typeof PublicDraftNote>>
  >,
  Expect<
    Equal<
      PropsOf<typeof AdminQueueMetricEditor>,
      PropsOf<typeof PublicQueueMetricEditor>
    >
  >,
]
