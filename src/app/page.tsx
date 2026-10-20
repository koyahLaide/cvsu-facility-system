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
import { Logo } from '@/components/layout/logo'
import { BrandLogo } from '@/components/layout/brand-logo'
import { AnimatedHeight } from '@/components/layout/animated-height'
import { LogOut, Wrench, ClipboardList, BellRing } from 'lucide-react'

export default function Home() {
  const { data: session, status } = useSession()
  const [showRegister, setShowRegister] = useState(false)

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

  // Not authenticated - show login/register
  if (status === 'unauthenticated' || !session) {
    const tabClass = (active: boolean) =>
      `relative z-10 rounded-md py-2 text-sm font-medium transition-colors duration-300 ${
        active ? 'text-white' : 'text-muted-foreground hover:text-foreground'
      }`

    const features = [
      { icon: Wrench, label: 'Submit requests' },
      { icon: ClipboardList, label: 'Track status' },
      { icon: BellRing, label: 'Get notified' },
    ]

    return (
      <div className="relative min-h-screen overflow-hidden bg-green-950">
        {/* Campus background — drop a photo at public/campus-bg.jpg; the gradient shows until then */}
        <div
          aria-hidden
          className="absolute inset-0 scale-105 bg-cover bg-center blur-sm"
          style={{
            backgroundImage:
              "url('/campus-bg.jpg'), linear-gradient(135deg, #14532d 0%, #166534 45%, #15803d 100%)",
          }}
        />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/40 via-green-950/40 to-black/70" />

        {/* Always white: it sits over the dark photo in both themes */}
        <div className="absolute top-4 right-4 z-10 [&_button]:text-white [&_button:hover]:bg-white/15 [&_button:hover]:text-white">
          <ThemeToggle />
        </div>

        <div className="relative flex min-h-screen flex-col items-center justify-center gap-6 px-4 pt-10 pb-16">
          {/* Brand header: CvSU seal + GSO logo */}
          <div className="flex flex-col items-center gap-4 text-center text-white animate-in fade-in slide-in-from-top-2 duration-500">
            <div className="flex items-center gap-5">
              <BrandLogo
                sources={['/cvsu-logo.png', '/logo.svg']}
                alt="Cavite State University seal"
                fallbackLabel="CvSU"
                size={96}
                className="drop-shadow-lg"
              />
              <span aria-hidden className="h-14 w-px bg-white/40" />
              <BrandLogo
                sources={['/GSO_logo.png']}
                alt="General Services Office logo"
                fallbackLabel="GSO"
                size={80}
                className="drop-shadow-lg"
              />
            </div>
            <div>
              <p className="text-balance text-[10px] font-medium uppercase tracking-[0.14em] text-green-200 sm:text-[11px] sm:tracking-[0.2em]">
                Cavite State University · General Services Office
              </p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight drop-shadow-md sm:text-4xl">
                Facility Services
              </h1>
            </div>
            <p className="text-balance rounded-sm bg-black/50 px-4 py-1 text-sm text-white/90 backdrop-blur-sm">
              Report, track and resolve campus facility issues in one place.
            </p>
          </div>

          {/* Auth card */}
          <div
            className={`w-full overflow-hidden rounded-xl border border-white/20 bg-card/95 shadow-2xl backdrop-blur animate-in fade-in slide-in-from-bottom-4 duration-500 transition-[max-width] ease-in-out motion-reduce:transition-none ${
              showRegister ? 'max-w-md' : 'max-w-sm'
            }`}
          >
            <div className="h-1 bg-gradient-to-r from-green-600 via-yellow-400 to-green-600" />

            <div role="tablist" className="relative m-4 mb-0 grid grid-cols-2 rounded-lg bg-muted p-1">
              {/* Sliding highlight behind the active tab */}
              <span
                aria-hidden
                className={`absolute inset-y-1 left-1 w-[calc(50%-0.25rem)] rounded-md bg-green-800 shadow-sm transition-transform duration-300 ease-out motion-reduce:transition-none ${
                  showRegister ? 'translate-x-full' : 'translate-x-0'
                }`}
              />
              <button
                type="button"
                role="tab"
                aria-selected={!showRegister}
                onClick={() => setShowRegister(false)}
                className={tabClass(!showRegister)}
              >
                Log in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showRegister}
                onClick={() => setShowRegister(true)}
                className={tabClass(showRegister)}
              >
                Register
              </button>
            </div>

            <AnimatedHeight>
              <div
                key={showRegister ? 'register' : 'login'}
                className={`animate-in fade-in duration-300 motion-reduce:animate-none ${
                  showRegister ? 'slide-in-from-right-4' : 'slide-in-from-left-4'
                }`}
              >
                {showRegister ? (
                  <RegisterForm onToggleForm={() => setShowRegister(false)} />
                ) : (
                  <LoginForm onToggleForm={() => setShowRegister(true)} />
                )}
              </div>
            </AnimatedHeight>
          </div>

          <ul className="flex flex-wrap justify-center gap-2 text-xs text-white/90">
            {features.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 backdrop-blur-sm"
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </li>
            ))}
          </ul>
        </div>

        <footer className="absolute inset-x-0 bottom-0 bg-black/60 px-4 py-1.5 text-center text-xs text-white">
          © 2026 Cavite State University - General Services Office
        </footer>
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
          <p>© 2026 Cavite State University - General Services Office</p>
        </div>
      </footer>
    </div>
  )
}