'use client'

import { useEffect, useRef, useState } from 'react'
import type { LucideIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(0)
  const frame = useRef<number | null>(null)

  useEffect(() => {
    const reduceMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches

    if (reduceMotion || target === 0) {
      // Defer one frame so the value lands without a cascade of renders.
      const id = requestAnimationFrame(() => setValue(target))
      return () => cancelAnimationFrame(id)
    }

    const startedAt = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - startedAt) / duration)
      // ease-out so the number settles instead of stopping abruptly
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(target * eased))
      if (progress < 1) frame.current = requestAnimationFrame(tick)
    }

    frame.current = requestAnimationFrame(tick)
    return () => {
      if (frame.current !== null) cancelAnimationFrame(frame.current)
    }
  }, [target, duration])

  return value
}

interface StatCardProps {
  label: string
  value: number
  caption: string
  icon: LucideIcon
  tone?: 'neutral' | 'pending' | 'resolved'
  /** Show a placeholder instead of a misleading 0 while data is in flight. */
  loading?: boolean
}

const TONE: Record<NonNullable<StatCardProps['tone']>, string> = {
  neutral: 'text-[#6f7d6c] dark:text-[#8f8f8f]',
  pending: 'text-[#b3812a] dark:text-[#e8c47a]',
  resolved: 'text-[#3f8a52] dark:text-[#8ed49b]'
}

export function StatCard({
  label,
  value,
  caption,
  icon: Icon,
  tone = 'neutral',
  loading = false
}: StatCardProps) {
  const display = useCountUp(value)

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#e7e8e1] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,16,0.04)] transition-shadow hover:shadow-[0_10px_24px_-18px_rgba(16,24,16,0.5)] motion-reduce:transition-none dark:border-white/10 dark:bg-[#262626]">
      {/* The card's icon sits behind the content as a soft watermark. */}
      <span
        aria-hidden
        className={cn(
          'pointer-events-none absolute -bottom-5 -right-4 opacity-[0.09] dark:opacity-[0.13]',
          TONE[tone]
        )}
      >
        <Icon className="h-32 w-32" strokeWidth={1.1} />
      </span>

      <div className="relative">
        <p className="text-[13px] font-medium text-[#5c6a59] dark:text-[#a1a1a1]">{label}</p>
        {loading ? (
          <span className="mt-2 block h-[30px] w-16 animate-pulse rounded-md bg-[#e7e8e1] dark:bg-white/10" />
        ) : (
          <p className="mt-1 text-[30px] font-bold leading-none tracking-tight text-[#16241a] dark:text-[#ededed]">
            {display}
          </p>
        )}
        <p className={cn('mt-4 text-[12.5px]', TONE[tone])}>{caption}</p>
      </div>
    </div>
  )
}
