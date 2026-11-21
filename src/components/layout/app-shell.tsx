'use client'

import { useState, type ReactNode } from 'react'
import Image from 'next/image'
import { signOut, useSession } from 'next-auth/react'
import { LogOut, Menu, type LucideIcon } from 'lucide-react'
import { Logo } from '@/components/layout/logo'
import { NotificationBell } from '@/components/notifications/notification-bell'
import { ThemeToggle } from '@/components/theme-toggle'
import { Button } from '@/components/ui/button'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'

export interface NavItem {
  id: string
  label: string
  icon: LucideIcon
}

interface AppShellProps {
  nav: NavItem[]
  active: string
  onSelect: (id: string) => void
  title: string
  subtitle?: string
  children: ReactNode
}

const ROLE_LABEL: Record<string, string> = {
  STUDENT: 'Student',
  FACULTY: 'Faculty',
  GSO_STAFF: 'GSO Staff',
  ADMIN: 'Administrator'
}

function SidebarBody({
  nav,
  active,
  onSelect
}: {
  nav: NavItem[]
  active: string
  onSelect: (id: string) => void
}) {
  return (
    <div className="relative flex h-full flex-col overflow-hidden bg-gradient-to-b from-[#14301d] via-[#1b3f27] to-[#245235]">
      {/* Campus photograph bleeding into the bottom of the rail, so the rail
          reads as a place rather than a flat block of green. */}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-64">
        <Image
          src="/campus-bg.jpg"
          alt=""
          fill
          sizes="264px"
          className="object-cover object-bottom opacity-45 saturate-[0.55]"
          priority={false}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#245235] via-[#1b3f27]/80 to-[#14301d]" />
      </div>

      <div className="relative flex items-center gap-3 px-5 pb-6 pt-6">
        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/10 ring-1 ring-white/15">
          <Logo size={26} />
        </span>
        <div className="leading-tight">
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#a8c09c]">CvSU</p>
          <p className="text-sm font-semibold text-white">Facility Services</p>
        </div>
      </div>

      <nav className="relative flex flex-1 flex-col gap-1 px-3">
        {nav.map((item) => {
          const Icon = item.icon
          const isActive = item.id === active
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'group flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-200',
                'motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e4f0d5]/70',
                isActive
                  ? 'bg-[#e4f0d5] text-[#16331f] shadow-[0_6px_16px_-8px_rgba(0,0,0,0.55)]'
                  : 'text-[#bfd2b4] hover:bg-white/10 hover:text-white'
              )}
            >
              <Icon
                className={cn(
                  'h-[18px] w-[18px] transition-transform duration-200 motion-reduce:transform-none',
                  isActive ? 'scale-105' : 'group-hover:scale-105'
                )}
              />
              <span className="truncate">{item.label}</span>
            </button>
          )
        })}
      </nav>

      <div className="relative px-5 pb-5 pt-6">
        <p className="text-[11px] leading-relaxed text-[#9fb794]">
          Cavite State University
          <br />
          General Services Office
        </p>
      </div>
    </div>
  )
}

export function AppShell({ nav, active, onSelect, title, subtitle, children }: AppShellProps) {
  const { data: session } = useSession()
  const [mobileOpen, setMobileOpen] = useState(false)

  const name = session?.user?.name ?? 'User'
  const email = session?.user?.email ?? ''
  const role = session?.user?.role ?? ''

  const handleSelect = (id: string) => {
    onSelect(id)
    setMobileOpen(false)
  }

  return (
    <div className="min-h-screen bg-[#f7f8f3] text-[#16241a] dark:bg-[#1e1e1e] dark:text-[#ededed]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[264px] lg:block">
        <SidebarBody nav={nav} active={active} onSelect={handleSelect} />
      </aside>

      <div className="flex min-h-screen flex-col lg:pl-[264px]">
        <header className="sticky top-0 z-30 border-b border-[#e7e8e1] bg-[#f7f8f3]/85 backdrop-blur dark:border-white/10 dark:bg-[#1e1e1e]/80">
          <div className="flex items-center gap-3 px-4 py-3 lg:px-8">
            <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
              <SheetTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="lg:hidden"
                  aria-label="Open navigation"
                >
                  <Menu className="h-5 w-5" />
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className="w-[264px] border-0 p-0">
                <SheetTitle className="sr-only">Navigation</SheetTitle>
                <SheetDescription className="sr-only">Main sections of the facility system</SheetDescription>
                <SidebarBody nav={nav} active={active} onSelect={handleSelect} />
              </SheetContent>
            </Sheet>

            <div className="min-w-0">
              <h1 className="truncate text-lg font-bold tracking-tight sm:text-xl">{title}</h1>
              {subtitle ? (
                <p className="truncate text-xs text-[#6a7568] dark:text-[#a1a1a1] sm:text-sm">{subtitle}</p>
              ) : null}
            </div>

            <div className="ml-auto flex items-center gap-1">
              <NotificationBell />
              <ThemeToggle />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" className="ml-1 h-9 rounded-full pl-1 pr-2">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback className="bg-[#2f6b3f] text-sm font-semibold text-white">
                        {name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="ml-2 hidden max-w-[9rem] truncate text-sm font-medium sm:block">
                      {name}
                    </span>
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent className="w-56" align="end" forceMount>
                  <DropdownMenuLabel className="font-normal">
                    <div className="flex flex-col space-y-1">
                      <p className="text-sm font-medium leading-none">{name}</p>
                      <p className="text-xs leading-none text-muted-foreground">{email}</p>
                      <p className="mt-1 text-xs leading-none text-muted-foreground">
                        Role: {ROLE_LABEL[role] ?? role}
                      </p>
                    </div>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={async () => {
                      // NextAuth resolves its redirect against NEXTAUTH_URL,
                      // which can point at another deployment, so move the tab
                      // ourselves instead of accepting its URL.
                      await signOut({ redirect: false })
                      window.location.href = '/'
                    }}
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Log out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>
        </header>

        <main className="flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
