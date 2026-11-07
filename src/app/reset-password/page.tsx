'use client'

import { Suspense, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { AuthShell } from '@/components/auth/auth-shell'
import { Loader2, Eye, EyeOff, Lock, CheckCircle2, Link2 } from 'lucide-react'

const resetSchema = z
  .object({
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string()
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword']
  })

type ResetFormData = z.infer<typeof resetSchema>

const CARD_CLASS =
  'w-full max-w-sm overflow-hidden rounded-xl border border-white/20 bg-card/95 shadow-2xl backdrop-blur animate-in fade-in slide-in-from-bottom-4 duration-500'
const BODY_CARD_CLASS = 'w-full gap-4 rounded-none border-0 bg-transparent py-6 shadow-none'
const PRIMARY_BUTTON_CLASS =
  'h-10 w-full rounded-md bg-green-800 text-sm font-semibold text-white hover:bg-green-900'

function ResetPasswordCard() {
  const router = useRouter()
  const token = useSearchParams().get('token')
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<ResetFormData>({
    resolver: zodResolver(resetSchema)
  })

  const onSubmit = async (data: ResetFormData) => {
    if (!token) return
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password: data.password })
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'We could not reset your password. Please try again.')
        return
      }

      setDone(true)
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (!token) {
    return (
      <Card className={BODY_CARD_CLASS}>
        <CardHeader className="text-center">
          <Link2 className="mx-auto mb-1 h-8 w-8 text-muted-foreground" />
          <h1 className="text-xl font-bold">Link not recognized</h1>
          <CardDescription>
            This page needs the link from your reset email. Open that link, or request a new one
            from the sign-in screen.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" className={PRIMARY_BUTTON_CLASS} onClick={() => router.push('/')}>
            Back to sign in
          </Button>
        </CardContent>
      </Card>
    )
  }

  if (done) {
    return (
      <Card className={BODY_CARD_CLASS}>
        <CardHeader className="text-center">
          <CheckCircle2 className="mx-auto mb-1 h-8 w-8 text-green-700" />
          <h1 className="text-xl font-bold">Password updated</h1>
          <CardDescription>
            Your password has been changed. You can now sign in with your new password.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button type="button" className={PRIMARY_BUTTON_CLASS} onClick={() => router.push('/')}>
            Go to sign in
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full gap-4 rounded-none border-0 bg-transparent py-4 shadow-none">
      <CardHeader className="text-center">
        <h1 className="text-xl font-bold">Choose a new password</h1>
        <CardDescription>Enter a new password for your Facility Services account</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="password">New password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="h-10 pr-10 pl-9"
                {...register('password')}
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoading}
                className="absolute top-1/2 right-3 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && <p className="text-sm text-destructive">{errors.password.message}</p>}
          </div>

          <div className="space-y-2">
            <Label htmlFor="confirmPassword">Confirm new password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="confirmPassword"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="h-10 pl-9"
                {...register('confirmPassword')}
                disabled={isLoading}
              />
            </div>
            {errors.confirmPassword && (
              <p className="text-sm text-destructive">{errors.confirmPassword.message}</p>
            )}
          </div>

          <Button type="submit" className={PRIMARY_BUTTON_CLASS} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Update password
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <div className={CARD_CLASS}>
        <div className="h-1 bg-gradient-to-r from-green-600 via-yellow-400 to-green-600" />
        <Suspense
          fallback={
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
              Loading…
            </div>
          }
        >
          <ResetPasswordCard />
        </Suspense>
      </div>
    </AuthShell>
  )
}
