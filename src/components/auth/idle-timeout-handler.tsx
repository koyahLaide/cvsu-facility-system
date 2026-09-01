'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle
} from '@/components/ui/alert-dialog'

// Sign the user out after this long with no mouse/keyboard/touch activity.
const IDLE_TIMEOUT_MS = 15 * 60 * 1000
// Show a "still there?" warning this long before actually signing out.
const WARNING_BEFORE_MS = 60 * 1000

// Dev-only shortcut for eyeballing the warning without waiting 14 minutes:
// visit the app with ?idleDebug=1 to shrink the timers to a few seconds.
// Never active in production, regardless of the URL.
const DEBUG_IDLE_TIMEOUT_MS = 15 * 1000
const DEBUG_WARNING_BEFORE_MS = 8 * 1000

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'] as const

/**
 * Mounted app-wide. Watches for user activity while signed in and
 * automatically signs the user out after IDLE_TIMEOUT_MS of inactivity,
 * warning them WARNING_BEFORE_MS beforehand so it's never a surprise.
 */
export function IdleTimeoutHandler() {
  const { status } = useSession()
  const [showWarning, setShowWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const lastActivityRef = useRef(Date.now())
  const [isDebug] = useState(
    () =>
      typeof window !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      new URLSearchParams(window.location.search).get('idleDebug') === '1'
  )

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now()
    setShowWarning(false)
  }, [])

  useEffect(() => {
    if (status !== 'authenticated') return

    lastActivityRef.current = Date.now()
    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, resetActivity, { passive: true })
    )

    const idleTimeout = isDebug ? DEBUG_IDLE_TIMEOUT_MS : IDLE_TIMEOUT_MS
    const warningBefore = isDebug ? DEBUG_WARNING_BEFORE_MS : WARNING_BEFORE_MS

    const interval = setInterval(() => {
      const remaining = idleTimeout - (Date.now() - lastActivityRef.current)

      if (remaining <= 0) {
        signOut({ callbackUrl: '/' })
        return
      }

      if (remaining <= warningBefore) {
        setSecondsLeft(Math.ceil(remaining / 1000))
        setShowWarning(true)
      } else {
        setShowWarning(false)
      }
    }, 1000)

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, resetActivity))
      clearInterval(interval)
    }
  }, [status, resetActivity, isDebug])

  if (status !== 'authenticated') return null

  return (
    <AlertDialog open={showWarning} onOpenChange={(open) => !open && resetActivity()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Still there?{isDebug && ' (debug mode)'}</AlertDialogTitle>
          <AlertDialogDescription>
            You've been inactive for a while. For your account&apos;s security, you&apos;ll be
            signed out in {secondsLeft} second{secondsLeft === 1 ? '' : 's'} unless you stay signed in.
            {isDebug && ' Timers are shortened because ?idleDebug=1 is in the URL — remove it to test the real 15-minute timeout.'}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={resetActivity}>Stay signed in</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
