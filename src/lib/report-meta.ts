// Shared presentation metadata for report status and category, used across
// report cards/lists/details and the personnel views. Single source of truth
// so status colors and category icons don't drift between components.
import {
  Hammer,
  BrickWall,
  Droplet,
  Zap,
  Wrench,
  FolderOpen,
  Layers,
  type LucideIcon
} from 'lucide-react'
import type { ReportStatus, Category, Specialization } from '@prisma/client'

interface StatusMeta {
  label: string
  badgeClass: string
  /**
   * Fill color for chart bars. The report lifecycle is mostly *ordinal* (a
   * funnel: SUBMITTED -> ... -> IN_PROGRESS gets a single-hue ramp, light to
   * dark, so color tracks progression) except the two outcomes that carry
   * real good/bad meaning, which take the reserved status palette instead —
   * RESOLVED (good) and REJECTED (critical) — and CLOSED, an administrative
   * end-state, which gets neutral ink rather than implying "more done".
   */
  chartHex: string
}

export const STATUS_META: Record<ReportStatus, StatusMeta> = {
  SUBMITTED: {
    label: 'Submitted',
    badgeClass: 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200',
    chartHex: '#86b6ef'
  },
  UNDER_REVIEW: {
    label: 'Under Review',
    badgeClass: 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200',
    chartHex: '#6da7ec'
  },
  FORWARDED_TO_GSO: {
    label: 'Forwarded to GSO',
    badgeClass: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200',
    chartHex: '#5598e7'
  },
  ACKNOWLEDGED: {
    label: 'Acknowledged',
    badgeClass: 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200',
    chartHex: '#3987e5'
  },
  IN_PROGRESS: {
    label: 'In Progress',
    badgeClass: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    chartHex: '#2a78d6'
  },
  RESOLVED: {
    label: 'Resolved',
    badgeClass: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    chartHex: '#0ca30c'
  },
  REJECTED: {
    label: 'Rejected',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
    chartHex: '#d03b3b'
  },
  CLOSED: {
    label: 'Closed',
    badgeClass: 'bg-gray-100 text-gray-600 dark:bg-gray-800 dark:text-gray-400',
    chartHex: '#898781'
  }
}

interface CategoryMeta {
  label: string
  icon: LucideIcon
}

export const CATEGORY_META: Record<Category, CategoryMeta> = {
  CARPENTRY: { label: 'Carpentry', icon: Hammer },
  MASONRY: { label: 'Masonry', icon: BrickWall },
  PLUMBING: { label: 'Plumbing', icon: Droplet },
  ELECTRICAL: { label: 'Electrical', icon: Zap },
  AUXILIARY: { label: 'Auxiliary', icon: Wrench }
}

// Shown when a report has no category assigned yet — a neutral "not yet
// categorized" icon rather than an unclear question mark.
export const UNCATEGORIZED_META: CategoryMeta = { label: 'Uncategorized', icon: FolderOpen }

export function getCategoryMeta(category: string | null | undefined): CategoryMeta {
  if (category && category in CATEGORY_META) {
    return CATEGORY_META[category as Category]
  }
  return UNCATEGORIZED_META
}

// Personnel specialization = the 5 categories plus a catch-all GENERAL.
export const SPECIALIZATION_META: Record<Specialization, CategoryMeta> = {
  ...CATEGORY_META,
  GENERAL: { label: 'General', icon: Layers }
}
