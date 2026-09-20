'use client'

import { useEffect, useRef, useState } from 'react'
import { cn } from '@/lib/utils'

interface BrandLogoProps {
  /** Image paths tried in order; the first one that loads is shown. */
  sources: string[]
  alt: string
  /** Short text shown in a round badge if none of the sources load. */
  fallbackLabel: string
  size?: number
  className?: string
}

export function BrandLogo({ sources, alt, fallbackLabel, size = 64, className }: BrandLogoProps) {
  const [index, setIndex] = useState(0)
  const imgRef = useRef<HTMLImageElement>(null)

  // An image can fail before React hydrates, in which case onError never fires.
  // (SVGs without intrinsic dimensions report naturalWidth 0, so skip them.)
  useEffect(() => {
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth === 0 && !sources[index]?.endsWith('.svg')) {
      setIndex((i) => i + 1)
    }
  }, [index, sources])

  const box = { width: size, height: size }

  if (index >= sources.length) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={cn(
          'flex shrink-0 items-center justify-center rounded-full bg-white/90 font-bold text-green-800 ring-2 ring-white/60',
          className
        )}
        style={{ ...box, fontSize: size * 0.28 }}
      >
        {fallbackLabel}
      </div>
    )
  }

  return (
    <img
      ref={imgRef}
      key={sources[index]}
      src={sources[index]}
      alt={alt}
      width={size}
      height={size}
      className={cn('shrink-0 object-contain', className)}
      style={box}
      onError={() => setIndex((i) => i + 1)}
    />
  )
}
