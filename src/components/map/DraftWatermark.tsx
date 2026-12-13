type Props = {
  onDark?: boolean
  compact?: boolean
}

/** Faint draft mark over the map. Clicks pass through to the map. */
export function DraftWatermark({ onDark = false, compact = false }: Props) {
  const className = [
    'draft-watermark',
    onDark ? 'draft-watermark--on-dark' : '',
    compact ? 'draft-watermark--compact' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return (
    <p className={className} aria-hidden="true">
      <span className="draft-watermark-mark">
        <span className="draft-watermark-kicker">DRAFT</span>
        <span className="draft-watermark-copy">For Internal Consideration</span>
      </span>
    </p>
  )
}
