'use client'

import { useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { RegisterForm } from '@/components/auth/register-form'
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form'
import { AuthShell } from '@/components/auth/auth-shell'
import { StudentDashboard } from '@/components/dashboard/student-dashboard'
import { FacultyDashboard } from '@/components/dashboard/faculty-dashboard'
import { GSODashboard } from '@/components/dashboard/gso-dashboard'
import { AdminDashboard } from '@/components/dashboard/admin-dashboard'
import { Chatbot } from '@/components/chat/chatbot'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { Button } from '@/components/ui/button'
import { ThemeToggle } from '@/components/theme-toggle'
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Logo } from '@/components/layout/logo'
import { AnimatedHeight } from '@/components/layout/animated-height'
import { LogOut } from 'lucide-react'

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

  // Authenticated - show dashboard based on role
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
    <div className="min-h-screen bg-background">
      {/* Top Navigation Bar for authenticated users */}
      <header className="bg-card border-b sticky top-0 z-20">
        <div className="container mx-auto px-4 py-2 flex justify-between items-center">
          <div className="flex items-center gap-2">
            <Logo size={32} />
            <div className="hidden sm:block">
              <p className="font-semibold text-sm">CvSU Facility Services</p>
            </div>
          </div>
          
          <div className="flex items-center gap-2">
            <NotificationBell />
            <ThemeToggle />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="relative h-8 w-8 rounded-full">
                  <Avatar className="h-8 w-8">
                    <AvatarFallback className="bg-primary text-primary-foreground">
                      {session.user.name?.charAt(0).toUpperCase() || 'U'}
                    </AvatarFallback>
                  </Avatar>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56" align="end" forceMount>
                <DropdownMenuLabel className="font-normal">
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium leading-none">{session.user.name}</p>
                    <p className="text-xs leading-none text-muted-foreground">
                      {session.user.email}
                    </p>
                    <p className="text-xs leading-none text-muted-foreground mt-1">
                      Role: {session.user.role}
                    </p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={() => signOut({ callbackUrl: '/' })}>
                  <LogOut className="mr-2 h-4 w-4" />
                  <span>Log out</span>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      {/* Dashboard Content */}
      {renderDashboard()}

      {/* Chatbot */}
      <Chatbot />

      {/* Footer */}
      <footer className="border-t bg-card py-4 mt-auto">
        <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
          <p>© 2026 Cavite State University</p>
        </div>
      </footer>
    </div>
  )
}