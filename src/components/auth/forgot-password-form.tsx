'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Mail, MailCheck } from 'lucide-react'

const forgotSchema = z.object({
  email: z.string().email('Invalid email address')
})

type ForgotFormData = z.infer<typeof forgotSchema>

interface ForgotPasswordFormProps {
  onBackToLogin: () => void
}

export function ForgotPasswordForm({ onBackToLogin }: ForgotPasswordFormProps) {
  const [error, setError] = useState<string | null>(null)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<ForgotFormData>({
    resolver: zodResolver(forgotSchema)
  })

  const onSubmit = async (data: ForgotFormData) => {
    setIsLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: data.email })
      })

      const result = await response.json()

      if (!response.ok) {
        setError(result.error || 'We could not send the reset email. Please try again.')
        return
      }

      setSentTo(data.email)
      setDevResetUrl(result.devResetUrl ?? null)
    } catch {
      setError('An error occurred. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  if (sentTo) {
    return (
      <Card className="w-full gap-4 rounded-none border-0 bg-transparent py-4 shadow-none">
        <CardHeader className="text-center">
          <MailCheck className="mx-auto mb-1 h-8 w-8 text-green-700" />
          <h1 className="text-xl font-bold">Check your email</h1>
          <CardDescription>
            If an account exists for <span className="font-medium text-foreground">{sentTo}</span>, a
            password reset link is on its way. The link expires in 30 minutes and can be used once.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {devResetUrl && (
            // Only returned while no mail provider is configured (development).
            <div className="rounded-md border border-dashed bg-muted/50 p-3 text-xs">
              <p className="mb-1 font-medium">Email is not configured yet</p>
              <p className="mb-2 text-muted-foreground">
                Set MAIL_FROM_EMAIL plus MAILJET_API_KEY and MAILJET_SECRET_KEY (or BREVO_API_KEY)
                to send real mail. For now, open the link directly:
              </p>
              <a className="break-all text-green-800 underline" href={devResetUrl}>
                {devResetUrl}
              </a>
            </div>
          )}
          <div className="text-center text-sm">
            <Button type="button" variant="link" className="p-0 h-auto" onClick={onBackToLogin}>
              Back to sign in
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full gap-4 rounded-none border-0 bg-transparent py-4 shadow-none">
      <CardHeader className="text-center">
        <h1 className="text-xl font-bold">Forgot password</h1>
        <CardDescription>
          Enter the email you registered with and we will send you a reset link
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <div className="space-y-2">
            <Label htmlFor="reset-email">Email</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="reset-email"
                type="email"
                placeholder="your.email@cvsu.edu.ph"
                className="h-10 pl-9"
                {...register('email')}
                disabled={isLoading}
              />
            </div>
            {errors.email && <p className="text-sm text-destructive">{errors.email.message}</p>}
          </div>

          <Button
            type="submit"
            className="h-10 w-full rounded-md bg-green-800 text-sm font-semibold text-white hover:bg-green-900"
            disabled={isLoading}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send reset link
          </Button>

          <div className="text-center text-sm">
            <Button type="button" variant="link" className="p-0 h-auto" onClick={onBackToLogin}>
              Back to sign in
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
