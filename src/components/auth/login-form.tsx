'use client'

import { useState } from 'react'
import { signIn } from 'next-auth/react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Eye, EyeOff, Mail, Lock } from 'lucide-react'

const loginSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required')
})

type LoginFormData = z.infer<typeof loginSchema>

interface LoginFormProps {
  onToggleForm: () => void
  onForgotPassword: () => void
}

export function LoginForm({ onToggleForm, onForgotPassword }: LoginFormProps) {
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors }
  } = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema)
  })

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true)
    setError(null)

    try {
      console.log('[LoginForm] Attempting login for:', data.email)
      
      const result = await signIn('credentials', {
        email: data.email,
        password: data.password,
        redirect: false
      })

      console.log('[LoginForm] signIn result:', result)

      if (result?.error) {
        console.error('[LoginForm] Login error:', result.error)
        setError('Invalid email or password. Please check your credentials.')
        setIsLoading(false)
      } else if (result?.ok) {
        console.log('[LoginForm] Login successful, verifying session...')
        
        // Wait a moment for the session to be set
        await new Promise(resolve => setTimeout(resolve, 500))
        
        // Verify the session was created
        const sessionCheck = await fetch('/api/auth/session', {
          credentials: 'include'
        })
        const sessionData = await sessionCheck.json()
        
        console.log('[LoginForm] Session check result:', sessionData)
        
        if (sessionData?.user) {
          console.log('[LoginForm] Session verified, reloading page...')
          // Successful login - reload to get fresh session
          window.location.reload()
        } else {
          console.error('[LoginForm] Session not created after login')
          setError('Login succeeded but session could not be created. Please try again.')
          setIsLoading(false)
        }
      } else {
        console.error('[LoginForm] Unexpected result:', result)
        setError('An unexpected error occurred. Please try again.')
        setIsLoading(false)
      }
    } catch (err) {
      console.error('[LoginForm] Exception:', err)
      setError('An error occurred. Please try again.')
      setIsLoading(false)
    }
  }

  return (
    <Card className="w-full gap-4 rounded-none border-0 bg-transparent py-4 shadow-none">
      <CardHeader className="text-center">
        <h1 className="text-xl font-bold">Facility Services</h1>
        <CardDescription>
          Report, track and resolve campus facility issues in one place.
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
            <Label htmlFor="email">Login</Label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                placeholder="your.email@cvsu.edu.ph"
                className="h-10 pl-9"
                {...register('email')}
                disabled={isLoading}
              />
            </div>
            {errors.email && (
              <p className="text-sm text-destructive">{errors.email.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                className="h-10 pl-9 pr-10"
                {...register('password')}
                disabled={isLoading}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                disabled={isLoading}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-sm text-destructive">{errors.password.message}</p>
            )}
          </div>

          <Button
            type="submit"
            className="h-10 w-full rounded-md bg-green-800 text-sm font-semibold text-white hover:bg-green-900"
            disabled={isLoading}
          >
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Log in
          </Button>

          <div className="text-center">
            <Button
              type="button"
              variant="link"
              className="h-auto p-0 text-sm text-muted-foreground"
              onClick={onForgotPassword}
            >
              Forgot password?
            </Button>
          </div>

          <div className="text-center text-sm">
            <span className="text-muted-foreground">Don&apos;t have an account? </span>
            <Button
              type="button"
              variant="link"
              className="p-0 h-auto"
              onClick={onToggleForm}
            >
              Register here
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
