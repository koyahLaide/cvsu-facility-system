// Chart color roles for the Analytics Dashboard. Single-hue sequential/brand
// ramps for magnitude comparisons — see src/lib/report-meta.ts for the report
// status ramp (ordinal + reserved status colors), used for the status chart.

// Brand green — matches the app's primary accent (buttons, active states).
// Used for "volume over time" and other single-series brand charts.
export const CHART_GREEN = { light: '#008300', dark: '#008300' }

// Sequential blue — used for magnitude comparisons (by department, by
// category) where bars are one series and hue just needs to read clearly,
// not carry per-bar identity.
export const CHART_BLUE = { light: '#2a78d6', dark: '#3987e5' }

// Reserved "good" status green — for metrics that are inherently positive
// outcomes (e.g. resolved-over-time), per the status-palette collision rule.
export const CHART_GOOD = { light: '#0ca30c', dark: '#0ca30c' }

export const CHART_GRID = { light: '#e1e0d9', dark: '#2c2c2a' }
export const CHART_MUTED = { light: '#898781', dark: '#898781' }
