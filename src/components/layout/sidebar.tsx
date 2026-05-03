'use client'

import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  FileText,
  Users,
  Building2,
  Settings,
  PlusCircle,
  MessageSquare,
  BarChart3,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'

interface SidebarProps {
  isOpen: boolean
  userRole: string
  activeView: string
  onViewChange: (view: string) => void
  onClose: () => void
}

interface NavItem {
  id: string
  label: string
  icon: React.ElementType
  roles: string[]
}

const navItems: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['STUDENT', 'FACULTY', 'GSO_STAFF', 'ADMIN'],
  },
  {
    id: 'submit',
    label: 'Submit Report',
    icon: PlusCircle,
    roles: ['STUDENT'],
  },
  {
    id: 'my-reports',
    label: 'My Reports',
    icon: FileText,
    roles: ['STUDENT'],
  },
  {
    id: 'department-reports',
    label: 'Department Reports',
    icon: Building2,
    roles: ['FACULTY'],
  },
  {
    id: 'all-reports',
    label: 'All Reports',
    icon: FileText,
    roles: ['GSO_STAFF', 'ADMIN'],
  },
  {
    id: 'assigned',
    label: 'Assigned to Me',
    icon: FileText,
    roles: ['GSO_STAFF'],
  },
  {
    id: 'users',
    label: 'Manage Users',
    icon: Users,
    roles: ['ADMIN'],
  },
  {
    id: 'departments',
    label: 'Departments',
    icon: Building2,
    roles: ['ADMIN'],
  },
  {
    id: 'analytics',
    label: 'Analytics',
    icon: BarChart3,
    roles: ['GSO_STAFF', 'ADMIN'],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    roles: ['ADMIN'],
  },
]

export function Sidebar({ isOpen, userRole, activeView, onViewChange, onClose }: SidebarProps) {
  const filteredItems = navItems.filter((item) => item.roles.includes(userRole))

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 md:hidden"
          onClick={onClose}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed left-0 top-16 z-50 h-[calc(100vh-4rem)] w-64 transform border-r bg-white transition-transform duration-300 ease-in-out md:relative md:top-0 md:h-[calc(100vh-4rem)] md:translate-x-0',
          isOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        <div className="flex h-full flex-col">
          {/* Mobile close button */}
          <div className="flex items-center justify-end p-4 md:hidden">
            <Button variant="ghost" size="icon" onClick={onClose}>
              <X className="h-5 w-5" />
            </Button>
          </div>

          <ScrollArea className="flex-1 px-3 py-2">
            <nav className="space-y-1">
              {filteredItems.map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    onViewChange(item.id)
                    onClose()
                  }}
                  className={cn(
                    'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                    activeView === item.id
                      ? 'bg-green-100 text-green-700'
                      : 'text-gray-700 hover:bg-gray-100'
                  )}
                >
                  <item.icon className="h-5 w-5" />
                  {item.label}
                </button>
              ))}
            </nav>
          </ScrollArea>

          {/* Chatbot button */}
          <div className="border-t p-3">
            <button
              onClick={() => {
                onViewChange('chatbot')
                onClose()
              }}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
                activeView === 'chatbot'
                  ? 'bg-green-100 text-green-700'
                  : 'text-gray-700 hover:bg-gray-100'
              )}
            >
              <MessageSquare className="h-5 w-5" />
              Need Help?
            </button>
          </div>
        </div>
      </aside>
    </>
  )
}
