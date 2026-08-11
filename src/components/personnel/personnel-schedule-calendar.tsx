'use client'

import { useMemo, useState } from 'react'
import { useSession } from 'next-auth/react'
import { useQuery } from '@tanstack/react-query'
import { Card, CardContent } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ChevronLeft, ChevronRight, Loader2, CalendarDays } from 'lucide-react'
import { addDays, format, isSameDay, isToday, startOfWeek } from 'date-fns'

type TaskStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'

interface ScheduleTask {
  id: string
  startTime: string
  endTime: string
  status: TaskStatus
  report: { id: string; ticketNumber: string; title: string }
}

interface SchedulePersonnel {
  id: string
  fullName: string
  employeeId: string
  specialization: string
  status: 'ACTIVE' | 'ON_LEAVE' | 'INACTIVE'
  taskSchedules: ScheduleTask[]
}

const statusBlockClass: Record<TaskStatus, string> = {
  SCHEDULED: 'bg-cyan-100 text-cyan-800 border-cyan-300 dark:bg-cyan-900/40 dark:text-cyan-200 dark:border-cyan-700',
  IN_PROGRESS: 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/40 dark:text-blue-200 dark:border-blue-700',
  COMPLETED: 'bg-green-100 text-green-800 border-green-300 dark:bg-green-900/40 dark:text-green-200 dark:border-green-700',
  CANCELLED: 'bg-gray-100 text-gray-800 border-gray-300 dark:bg-gray-800 dark:text-gray-200 dark:border-gray-600'
}

export function PersonnelScheduleCalendar() {
  const { data: session } = useSession()
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date(), { weekStartsOn: 1 }))

  const weekStartISO = weekStart.toISOString()

  const { data, isLoading } = useQuery<{ personnel: SchedulePersonnel[] }>({
    queryKey: ['personnel-schedule', weekStartISO],
    queryFn: async () => {
      const params = new URLSearchParams({ weekStart: weekStartISO })
      const response = await fetch(`/api/personnel/schedule?${params.toString()}`, { credentials: 'include' })
      if (!response.ok) return { personnel: [] }
      return response.json()
    },
    enabled: !!session?.user
  })

  const personnel = data?.personnel || []

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)),
    [weekStart]
  )

  const goToPrevWeek = () => setWeekStart((d) => addDays(d, -7))
  const goToNextWeek = () => setWeekStart((d) => addDays(d, 7))
  const goToThisWeek = () => setWeekStart(startOfWeek(new Date(), { weekStartsOn: 1 }))

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex items-center gap-2 text-sm font-medium">
          <CalendarDays className="w-4 h-4" />
          {format(days[0], 'MMM d')} – {format(days[6], 'MMM d, yyyy')}
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={goToPrevWeek}>
            <ChevronLeft className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="sm" onClick={goToThisWeek}>This Week</Button>
          <Button variant="outline" size="sm" onClick={goToNextWeek}>
            <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          {isLoading ? (
            <div className="flex justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
            </div>
          ) : personnel.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-12">No personnel found</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse min-w-[900px]">
                <thead>
                  <tr>
                    <th className="text-left p-3 border-b border-r bg-muted/50 sticky left-0 z-10 w-48 min-w-48">
                      Personnel
                    </th>
                    {days.map((day) => (
                      <th
                        key={day.toISOString()}
                        className={`text-left p-3 border-b text-xs font-medium min-w-32 ${isToday(day) ? 'bg-primary/10' : 'bg-muted/50'}`}
                      >
                        <div>{format(day, 'EEE')}</div>
                        <div className="text-muted-foreground font-normal">{format(day, 'MMM d')}</div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {personnel.map((p) => (
                    <tr key={p.id} className="align-top">
                      <td className="p-3 border-b border-r sticky left-0 z-10 bg-card">
                        <div className="font-medium text-sm">{p.fullName}</div>
                        <div className="text-xs text-muted-foreground">{p.employeeId}</div>
                        {p.status === 'ON_LEAVE' && (
                          <Badge className="mt-1 bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                            On Leave
                          </Badge>
                        )}
                      </td>
                      {days.map((day) => {
                        const dayTasks = p.taskSchedules.filter((t) => isSameDay(new Date(t.startTime), day))
                        return (
                          <td key={day.toISOString()} className={`p-2 border-b align-top ${isToday(day) ? 'bg-primary/5' : ''}`}>
                            <div className="space-y-1">
                              {dayTasks.map((t) => (
                                <div
                                  key={t.id}
                                  title={t.report.title}
                                  className={`text-xs rounded border px-2 py-1 ${statusBlockClass[t.status]}`}
                                >
                                  <div className="font-mono font-medium truncate">{t.report.ticketNumber}</div>
                                  <div>{format(new Date(t.startTime), 'p')}–{format(new Date(t.endTime), 'p')}</div>
                                </div>
                              ))}
                            </div>
                          </td>
                        )
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex flex-wrap gap-3 text-xs text-muted-foreground items-center">
        <span className="font-medium">Legend:</span>
        {(['SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'] as TaskStatus[]).map((s) => (
          <span key={s} className="flex items-center gap-1.5">
            <span className={`w-3 h-3 rounded border ${statusBlockClass[s]}`} />
            {s.replace(/_/g, ' ')}
          </span>
        ))}
      </div>
    </div>
  )
}
