import { useState } from 'react'
import { useAdminSession } from '../components/auth/adminSession'
import { useQueueWeights } from '../components/queue/queueWeightsContext'
import { MetricWeightsTable } from '../components/sidebar/MetricWeightsTable'

/** Signed-in account controls. The public edition renders nothing here. */
export function AccountMenu() {
  const { email, signOut } = useAdminSession()
  const [busy, setBusy] = useState(false)

  return (
    <div className="sidebar-account">
      <p className="sidebar-account-email" title={email}>
        {email}
      </p>
      <button
        type="button"
        className="sidebar-account-signout"
        disabled={busy}
        onClick={() => {
          setBusy(true)
          void signOut().finally(() => setBusy(false))
        }}
      >
        Log off
      </button>
    </div>
  )
}

/** Shown only in the admin edition. */
export function DraftNote() {
  return (
    <p className="sidebar-intro-note">
      Note: This is a DRAFT webtool, the data and functionality is intended
      only for internal review.
    </p>
  )
}

function QueueMetricEditorForUser() {
  const saved = useQueueWeights()
  const status =
    saved.phase === 'loading'
      ? 'Loading your saved weights…'
      : saved.phase === 'saving'
        ? 'Saving your weights…'
        : saved.phase === 'saved'
          ? 'Saved to your account.'
          : null

  return (
    <>
      <h2 className="sidebar-section-title" id="queue-metric-title">
        Renovation Queue Metric
      </h2>
      <p className="sidebar-section-copy">
        Adjust how each metric contributes to the renovation queue. Expand a
        metric to set its submetric and adjust its weights. Grey metrics have
        no school data yet, so their percentages stay locked. Your changes are
        saved to this account.
      </p>
      {saved.phase === 'error' ? (
        <p className="sidebar-save-status is-error" role="alert">
          {saved.message ?? 'Could not save your weights.'}{' '}
          <button
            type="button"
            className="sidebar-save-retry"
            onClick={saved.retry}
          >
            Try again
          </button>
        </p>
      ) : status ? (
        <p className="sidebar-save-status" role="status">
          {status}
        </p>
      ) : null}
      {saved.loaded ? (
        <MetricWeightsTable
          weights={saved.weights}
          subWeights={saved.subWeights}
          onChange={saved.setWeight}
          onSubChange={saved.setSubWeight}
        />
      ) : null}
    </>
  )
}

/** Weight controls only in the admin edition. */
export function QueueMetricEditor() {
  const { userId } = useAdminSession()
  return <QueueMetricEditorForUser key={userId} />
}
