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
import { LogOut, User, Settings } from 'lucide-react'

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
      <div className="min-h-screen flex flex-col bg-gradient-to-b from-background to-muted">
        {/* Header */}
        <header className="border-b bg-card/50 backdrop-blur-sm sticky top-0 z-10">
          <div className="container mx-auto px-4 py-4 flex justify-between items-center">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 bg-green-600 rounded-full flex items-center justify-center">
                <span className="text-xl text-white font-bold">C</span>
              </div>
              <div>
                <h1 className="font-bold text-lg">CvSU Facility Services</h1>
                <p className="text-xs text-muted-foreground">Maintenance Request System</p>
              </div>
            </div>
            <ThemeToggle />
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 flex items-center justify-center p-4">
          {showRegister ? (
            <RegisterForm onToggleForm={() => setShowRegister(false)} />
          ) : (
            <LoginForm onToggleForm={() => setShowRegister(true)} />
          )}
        </main>

        {/* Footer */}
        <footer className="border-t bg-card/50 backdrop-blur-sm py-4">
          <div className="container mx-auto px-4 text-center text-sm text-muted-foreground">
            <p>© 2024 Cavite State University - General Services Office</p>
            <p className="text-xs mt-1">Facility Services and Maintenance Request System</p>
          </div>
        </footer>
      </div>
    )
  }

  // Authenticated - show dashboard based on role
   const renderDashboard = () => {
    switch (session.user.role) {
      case 'STUDENT':
      case 'FACULTY':
        return <StudentDashboard />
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
                <DropdownMenuItem>
                  <User className="mr-2 h-4 w-4" />
                  <span>Profile</span>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <Settings className="mr-2 h-4 w-4" />
                  <span>Settings</span>
                </DropdownMenuItem>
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
          <p>© 2024 Cavite State University - General Services Office</p>
        </div>
      </footer>
    </div>
  )
}
