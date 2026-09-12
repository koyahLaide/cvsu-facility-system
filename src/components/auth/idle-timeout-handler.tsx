'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'

// Sign the user out after this long with no mouse/keyboard/touch activity.
const IDLE_TIMEOUT_MS = 10 * 60 * 1000

// Dev-only shortcut for eyeballing the timeout without waiting 10 minutes:
// visit the app with ?idleDebug=1 to shrink the timer to a few seconds.
// Never active in production, regardless of the URL.
const DEBUG_IDLE_TIMEOUT_MS = 15 * 1000

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'] as const

/**
 * Mounted app-wide. Watches for user activity while signed in and
 * automatically signs the user out after IDLE_TIMEOUT_MS of inactivity,
 * with no confirmation prompt.
 */
export function IdleTimeoutHandler() {
  const { status } = useSession()
  const lastActivityRef = useRef(Date.now())
  const [isDebug] = useState(
    () =>
      typeof window !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      new URLSearchParams(window.location.search).get('idleDebug') === '1'
  )

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now()
  }, [])

  useEffect(() => {
    if (status !== 'authenticated') return

    lastActivityRef.current = Date.now()
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, resetActivity, { passive: true })
    )

    const idleTimeout = isDebug ? DEBUG_IDLE_TIMEOUT_MS : IDLE_TIMEOUT_MS

    const interval = setInterval(() => {
      const remaining = idleTimeout - (Date.now() - lastActivityRef.current)

      if (remaining <= 0) {
        signOut({ callbackUrl: '/' })
      }
    }, 1000)

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, resetActivity))
      clearInterval(interval)
    }
  }, [status, resetActivity, isDebug])

  return null
}
