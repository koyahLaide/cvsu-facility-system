'use client'

import { useState } from 'react'
import { useSession } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { RegisterForm } from '@/components/auth/register-form'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import { AuthShell } from '@/components/auth/auth-shell'
import { StudentDashboard } from '@/components/dashboard/student-dashboard'
import { FacultyDashboard } from '@/components/dashboard/faculty-dashboard'
import { GSODashboard } from '@/components/dashboard/gso-dashboard'
import { AdminDashboard } from '@/components/dashboard/admin-dashboard'
import { Chatbot } from '@/components/chat/chatbot'
import { Logo } from '@/components/layout/logo'
import { AnimatedHeight } from '@/components/layout/animated-height'

type AuthView = 'login' | 'register' | 'forgot'

export default function Home() {
  const { data: session, status } = useSession()
  const [view, setView] = useState<AuthView>('login')

  // Loading state
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-center">
          <Logo size={64} className="mx-auto mb-4" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Not authenticated - show login, register or forgot password
  if (status === 'unauthenticated' || !session) {
    return (
      <AuthShell>
        {/* Auth card */}
        <div
          className={`w-full overflow-hidden rounded-xl border border-white/20 bg-card/95 shadow-2xl backdrop-blur animate-in fade-in slide-in-from-bottom-4 duration-500 transition-[max-width] ease-in-out motion-reduce:transition-none ${
            view === 'register' ? 'max-w-md' : 'max-w-sm'
          }`}
        >
          <div className="h-1 bg-gradient-to-r from-green-600 via-yellow-400 to-green-600" />

          <AnimatedHeight>
            <div
              key={view}
              className={`animate-in fade-in duration-300 motion-reduce:animate-none ${
                view === 'login' ? 'slide-in-from-left-4' : 'slide-in-from-right-4'
              }`}
            >
              {view === 'register' && <RegisterForm onToggleForm={() => setView('login')} />}
              {view === 'login' && (
                <LoginForm
                  onToggleForm={() => setView('register')}
                  onForgotPassword={() => setView('forgot')}
                />
              )}
              {view === 'forgot' && <ForgotPasswordForm onBackToLogin={() => setView('login')} />}
            </div>
          </AnimatedHeight>
        </div>
      </AuthShell>
    )
  }

  // Authenticated - every dashboard renders the shared sidebar shell itself.
  const renderDashboard = () => {
    switch (session.user.role) {
      case 'STUDENT':
        return <StudentDashboard />
      case 'FACULTY':
        return <FacultyDashboard />
      case 'GSO_STAFF':
        return <GSODashboard />
      case 'ADMIN':
        return <AdminDashboard />
      default:
        return <StudentDashboard />
    }
  }

  return (
    <>
      {renderDashboard()}
      <Chatbot />
    </>
  )
}
