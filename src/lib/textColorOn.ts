function parseHex(fill: string): [number, number, number] | null {
  const raw = fill.trim()
  if (!raw.startsWith('#')) return null
  const hex = raw.slice(1)
  const full =
    hex.length === 3
      ? hex
          .split('')
          .map((char) => char + char)
          .join('')
      : hex
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null
  return [
    Number.parseInt(full.slice(0, 2), 16),
    Number.parseInt(full.slice(2, 4), 16),
    Number.parseInt(full.slice(4, 6), 16),
  ]
}

function linear(channel: number) {
  const s = channel / 255
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
}

/**
 * Text color with at least 4.5:1 contrast on a solid fill (WCAG 2.1 AA).
 * White is used only on fills dark enough for that ratio.
 */
export function textColorOn(fill: string): string {
  const rgb = parseHex(fill)
  if (!rgb) return '#1a1208'
  const luminance =
    0.2126 * linear(rgb[0]) + 0.7152 * linear(rgb[1]) + 0.0722 * linear(rgb[2])
  return luminance <= 0.183 ? '#ffffff' : '#1a1208'
}
