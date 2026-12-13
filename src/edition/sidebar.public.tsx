/** Public edition. Account and weight controls stay empty. */
export function AccountMenu() {
  return null
}

/** Shown in both editions so the draft notice meets text-contrast requirements. */
export function DraftNote() {
  return (
    <p className="sidebar-intro-note">
      Note: This is a DRAFT webtool, the data and functionality is intended
      only for internal review.
    </p>
  )
}

export function QueueMetricEditor() {
  return null
}
