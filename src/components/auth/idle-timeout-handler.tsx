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

// Persisted per-tab so a mobile browser backgrounding/discarding this tab
// (home button, switching apps) and silently reloading it later doesn't
// reset the idle clock to "now" on remount - the real last-activity time
// survives in sessionStorage.
const LAST_ACTIVITY_STORAGE_KEY = 'idle-timeout:last-activity'
const PERSIST_THROTTLE_MS = 5 * 1000

function readStoredActivity(): number | null {
  try {
    const raw = window.sessionStorage.getItem(LAST_ACTIVITY_STORAGE_KEY)
    const parsed = raw ? Number(raw) : NaN
    return Number.isFinite(parsed) ? parsed : null
  } catch {
    return null
  }
}

function writeStoredActivity(value: number) {
  try {
    window.sessionStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, String(value))
  } catch {
    // Ignore (private browsing, storage disabled, etc).
  }
}

function clearStoredActivity() {
  try {
    window.sessionStorage.removeItem(LAST_ACTIVITY_STORAGE_KEY)
  } catch {
    // Ignore.
  }
}

/**
 * Mounted app-wide. Watches for user activity while signed in. After
 * IDLE_TIMEOUT_MS of inactivity it shows a warning dialog; if the user
 * hasn't confirmed they're still there within WARNING_DURATION_MS, they're
 * signed out. While the warning is up, only the "Stay signed in" button
 * counts as activity — ambient mouse/keyboard input is ignored so the
 * dialog reflects an explicit confirmation, not a stray movement.
 *
 * Last-activity time is mirrored to sessionStorage and re-checked on
 * visibilitychange, so backgrounding the tab on mobile (home button, app
 * switch) still leads to a sign-out once you return - even if the browser
 * silently discarded/reloaded the tab while hidden, or throttled the
 * interval so it never fired while backgrounded.
 */
export function IdleTimeoutHandler() {
  const { status } = useSession()
  const lastActivityRef = useRef(Date.now())
  const lastPersistRef = useRef(0)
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
    const now = Date.now()
    lastActivityRef.current = now
    if (now - lastPersistRef.current >= PERSIST_THROTTLE_MS) {
      lastPersistRef.current = now
      writeStoredActivity(now)
    }
  }, [])

  const stayLoggedIn = useCallback(() => {
    resetActivity()
    warningActiveRef.current = false
    setShowWarning(false)
  }, [resetActivity])

  useEffect(() => {
    if (status !== 'authenticated') {
      clearStoredActivity()
      return
    }

    const stored = readStoredActivity()
    lastActivityRef.current = stored ?? Date.now()
    lastPersistRef.current = Date.now()
    warningActiveRef.current = false

    const handleActivity = () => {
      if (!warningActiveRef.current) resetActivity()
    }

    const checkIdle = () => {
      const elapsed = Date.now() - lastActivityRef.current
      const totalTimeout = idleTimeout + warningDuration

      if (elapsed >= totalTimeout) {
        clearStoredActivity()
        // NextAuth resolves its redirect against NEXTAUTH_URL, which can point
        // at a different deployment than the one being used, so sign out
        // without redirect and move this tab ourselves.
        void signOut({ redirect: false }).then(() => {
          window.location.href = '/'
        })
        return
      }

      if (elapsed >= idleTimeout) {
        warningActiveRef.current = true
        setShowWarning(true)
        setSecondsLeft(Math.max(0, Math.ceil((totalTimeout - elapsed) / 1000)))
      }
    }

    // Re-check immediately on regaining visibility instead of waiting for
    // the next interval tick - mobile browsers can suspend or heavily
    // throttle setInterval while a tab is backgrounded.
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') checkIdle()
    }

    ACTIVITY_EVENTS.forEach((event) =>
      window.addEventListener(event, handleActivity, { passive: true })
    )
    document.addEventListener('visibilitychange', handleVisibility)

    const interval = setInterval(checkIdle, 1000)

    return () => {
      ACTIVITY_EVENTS.forEach((event) => window.removeEventListener(event, handleActivity))
      document.removeEventListener('visibilitychange', handleVisibility)
      clearInterval(interval)
      // Hide any open warning when the session changes (e.g. sign-out),
      // so it never carries over into the next session.
      warningActiveRef.current = false
      setShowWarning(false)
    }
  }, [status, resetActivity, idleTimeout, warningDuration])

  if (!showWarning) return null

  return (
    <AlertDialog open={showWarning}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Are you still there?</AlertDialogTitle>
          <AlertDialogDescription>
            {`You've been inactive for a while. For your security, you'll be signed out in ${secondsLeft} second${
              secondsLeft === 1 ? '' : 's'
            } unless you confirm you're still here.`}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogAction onClick={stayLoggedIn}>Stay signed in</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
