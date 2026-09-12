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
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'

// Warn the user after this long with no mouse/keyboard/touch activity.
const IDLE_TIMEOUT_MS = 10 * 60 * 1000

// How long the "are you still there?" warning stays up before signing out.
const WARNING_DURATION_MS = 30 * 1000

// Dev-only shortcut for eyeballing the timers without waiting minutes:
// visit the app with ?idleDebug=1 to shrink both. Never active in
// production, regardless of the URL.
const DEBUG_IDLE_TIMEOUT_MS = 15 * 1000
const DEBUG_WARNING_DURATION_MS = 5 * 1000

const ACTIVITY_EVENTS = ['mousemove', 'mousedown', 'keydown', 'touchstart', 'scroll'] as const

/**
 * Mounted app-wide. Watches for user activity while signed in. After
 * IDLE_TIMEOUT_MS of inactivity it shows a warning dialog; if the user
 * hasn't confirmed they're still there within WARNING_DURATION_MS, they're
 * signed out. While the warning is up, only the "Stay signed in" button
 * counts as activity — ambient mouse/keyboard input is ignored so the
 * dialog reflects an explicit confirmation, not a stray movement.
 */
export function IdleTimeoutHandler() {
  const { status } = useSession()
  const lastActivityRef = useRef(Date.now())
  const warningActiveRef = useRef(false)
  const [showWarning, setShowWarning] = useState(false)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const [isDebug] = useState(
    () =>
      typeof window !== 'undefined' &&
      process.env.NODE_ENV !== 'production' &&
      new URLSearchParams(window.location.search).get('idleDebug') === '1'
  )

  const idleTimeout = isDebug ? DEBUG_IDLE_TIMEOUT_MS : IDLE_TIMEOUT_MS
  const warningDuration = isDebug ? DEBUG_WARNING_DURATION_MS : WARNING_DURATION_MS

  const resetActivity = useCallback(() => {
    lastActivityRef.current = Date.now()
  }, [])

  const stayLoggedIn = useCallback(() => {
    resetActivity()
    warningActiveRef.current = false
    setShowWarning(false)
  }, [resetActivity])

  useEffect(() => {
    if (status !== 'authenticated') return

    lastActivityRef.current = Date.now()
    warningActiveRef.current = false
    setShowWarning(false)

    const handleActivity = () => {
      if (!warningActiveRef.current) resetActivity()
    }

    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true })
    )

    const interval = setInterval(() => {
      const elapsed = Date.now() - lastActivityRef.current
      const totalTimeout = idleTimeout + warningDuration

      if (elapsed >= totalTimeout) {
        signOut({ callbackUrl: '/' })
        return
      }

      if (elapsed >= idleTimeout) {
        warningActiveRef.current = true
        setShowWarning(true)
        setSecondsLeft(Math.max(0, Math.ceil((totalTimeout - elapsed) / 1000)))
      }
    }, 1000)

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, handleActivity))
      clearInterval(interval)
    }
  }, [status, resetActivity, idleTimeout, warningDuration])

  if (!showWarning) return null

  return (
    <AlertDialog open={showWarning}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you still there?</AlertDialogTitle>
          <AlertDialogDescription>
            You&apos;ve been inactive for a while. For your security, you&apos;ll be signed
            out in {secondsLeft} second{secondsLeft === 1 ? '' : 's'} unless you confirm
            you&apos;re still here.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={stayLoggedIn}>Stay signed in</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
