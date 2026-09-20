'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'

// Smoothly animates its own height whenever its content changes size
// (switching forms, validation alerts appearing, dropdowns loading, ...).
export function AnimatedHeight({ children }: { children: ReactNode }) {
  const innerRef = useRef<HTMLDivElement>(null)
  const [height, setHeight] = useState<number>()

  useEffect(() => {
    const el = innerRef.current
    if (!el) return
    const observer = new ResizeObserver(() => setHeight(el.offsetHeight))
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <div
      style={{ height }}
      className="overflow-hidden transition-[height] duration-300 ease-in-out motion-reduce:transition-none"
    >
      <div ref={innerRef}>{children}</div>
    </div>
  )
}
