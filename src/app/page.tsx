'use client'

import { useState } from 'react'
import { useSession, signOut } from 'next-auth/react'
import { LoginForm } from '@/components/auth/login-form'
import { RegisterForm } from '@/components/auth/register-form'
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
import { LogOut, Wrench, ClipboardList, BellRing } from 'lucide-react'

export default function Home() {
  const { data: session, status } = useSession()
  const [showRegister, setShowRegister] = useState(false)

  // Loading state
  if (status === 'loading') {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="animate-pulse text-center">
          <div className="w-16 h-16 bg-primary rounded-full mx-auto mb-4 flex items-center justify-center">
            <span className="text-3xl text-primary-foreground font-bold">C</span>
          </div>
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    )
  }

  // Not authenticated - show login/register
  if (status === 'unauthenticated' || !session) {
    return (
      <div className="min-h-screen flex">
        {/* Brand panel */}
        <div className="hidden lg:flex lg:w-1/2 relative flex-col justify-between p-12 bg-gradient-to-br from-green-600 to-green-800 text-white overflow-hidden">
          <div className="absolute -top-24 -right-24 w-96 h-96 rounded-full bg-white/10" />
          <div className="absolute -bottom-32 -left-16 w-80 h-80 rounded-full bg-white/5" />

          <div className="relative flex items-center gap-3">
            <div className="w-10 h-10 bg-white/15 rounded-full flex items-center justify-center backdrop-blur-sm">
              <span className="text-xl font-bold">C</span>
            </div>
            <div>
              <p className="font-bold leading-tight">CvSU Facility Services</p>
              <p className="text-xs text-white/70">Maintenance Request System</p>
            </div>
          </div>

          <div className="relative space-y-6">
            <h2 className="text-3xl font-bold leading-tight">
              Report and track facility issues, all in one place.
            </h2>
            <ul className="space-y-4">
              <li className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <Wrench className="h-4 w-4" />
                </div>
                <span className="text-sm text-white/90">Submit maintenance requests in seconds</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <ClipboardList className="h-4 w-4" />
                </div>
                <span className="text-sm text-white/90">Track request status from start to finish</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-white/10 flex items-center justify-center shrink-0">
                  <BellRing className="h-4 w-4" />
                </div>
                <span className="text-sm text-white/90">Get notified the moment things change</span>
              </li>
            </ul>
          </div>

          <p className="relative text-xs text-white/60">
            © 2026 Cavite State University - General Services Office
          </p>
        </div>

        {/* Form panel */}
        <div className="flex-1 flex flex-col bg-[#f4f7f5] dark:bg-[#050505] relative overflow-hidden">
          <div className="absolute -top-32 -right-24 w-96 h-96 rounded-full bg-green-600/30 dark:bg-green-500/20 blur-3xl pointer-events-none" />
          <div className="absolute -bottom-40 -left-24 w-80 h-80 rounded-full bg-green-600/20 dark:bg-green-500/10 blur-3xl pointer-events-none" />

          <div className="relative flex justify-between items-center p-4 lg:justify-end">
            <div className="flex items-center gap-2 lg:hidden">
              <div className="w-9 h-9 bg-green-600 rounded-full flex items-center justify-center">
                <span className="text-lg text-white font-bold">C</span>
              </div>
              <div>
                <p className="font-semibold text-sm leading-tight">CvSU Facility Services</p>
                <p className="text-xs text-muted-foreground">Maintenance Request System</p>
              </div>
            </div>
            <ThemeToggle />
          </div>

          <div className="relative flex-1 flex items-center justify-center p-4">
            {showRegister ? (
              <RegisterForm onToggleForm={() => setShowRegister(false)} />
            ) : (
              <LoginForm onToggleForm={() => setShowRegister(true)} />
            )}
          </div>

          <footer className="relative p-4 text-center text-xs text-muted-foreground lg:hidden">
            © 2026 Cavite State University - General Services Office
          </footer>
        </div>
      </div>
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
            <div className="w-8 h-8 bg-green-600 rounded-full flex items-center justify-center">
              <span className="text-lg text-white font-bold">C</span>
            </div>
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
          <p>© 2026 Cavite State University - General Services Office</p>
        </div>
      </footer>
    </div>
  )
}