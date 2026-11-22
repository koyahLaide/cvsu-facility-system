'use client'

import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { fetchAllReports } from '@/lib/fetch-all-reports'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { ReportsTable } from '@/components/reports/reports-table'
import { PriorityBadge, StatusPill } from '@/components/reports/status-pill'
import { CategorySelect, TicketManageFooter } from '@/components/reports/ticket-actions'
import { TicketDetailsModal } from '@/components/reports/ticket-details-modal'
import { StatCard } from '@/components/dashboard/stat-card'
import { AppShell, type NavItem } from '@/components/layout/app-shell'
import { PersonnelManagement } from '@/components/personnel/personnel-management'
import { AnalyticsCharts } from '@/components/dashboard/analytics-charts'
import {
  FileText,
  Clock,
  CheckCircle,
  ArrowDownToLine,
  Wrench,
  AlertTriangle,
  Loader2,
  BarChart3,
  TrendingUp,
  History,
  Building2,
  Eye,
  UserCog
} from 'lucide-react'
import { Priority } from '@prisma/client'
import { ReportType } from '@/types/report'
import { STATUS_META } from '@/lib/report-meta'

const NAV: NavItem[] = [
  { id: 'overview', label: 'Dashboard', icon: FileText },
  { id: 'queue', label: 'Queue', icon: Clock },
  { id: 'active', label: 'Active', icon: Wrench },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'personnel', label: 'Personnel', icon: UserCog }
]

export function GSODashboard() {
  const { data: session, status } = useSession()
  const queryClient = useQueryClient()
  const [activeTab, setActiveTab] = useState('overview')
  // 'URGENT' narrows the queue to the escalated tickets the banner points at.
  const [queueFilter, setQueueFilter] = useState<'ALL' | 'URGENT'>('ALL')
  const [selectedReport, setSelectedReport] = useState<ReportType | null>(null)

  // Fetch all reports
  const { data: reports = [], isLoading, error, refetch } = useQuery({
    queryKey: ['reports'],
    queryFn: fetchAllReports,
    enabled: !!session?.user,
    retry: 1
  })

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      const response = await fetch('/api/statistics', {
        credentials: 'include'
      })
      if (!response.ok) return null
      return response.json()
    },
    enabled: !!session?.user
  })

  // All statuses that are still open / need attention
  const activeStatuses = ['SUBMITTED', 'UNDER_REVIEW', 'FORWARDED_TO_GSO', 'ACKNOWLEDGED', 'IN_PROGRESS']

  // Reports waiting for GSO action (everything not yet resolved/rejected/closed)
  const newReports = (reports || []).filter((r: ReportType) =>
    ['SUBMITTED', 'UNDER_REVIEW', 'FORWARDED_TO_GSO', 'ACKNOWLEDGED'].includes(r.status)
  )
  const inProgress = (reports || []).filter((r: ReportType) => r.status === 'IN_PROGRESS')

  // Urgent reports still open
  const urgentReports = (reports || []).filter((r: ReportType) =>
    r.priority === 'URGENT' && activeStatuses.includes(r.status)
  )
  
  // Count CLOSED as resolved too, matching the student card and the analytics
  // breakdown, so the same word doesn't mean two different numbers.
  const resolvedReports = (reports || []).filter(
    (r: ReportType) => r.status === 'RESOLVED' || r.status === 'CLOSED'
  )

  // Handler for viewing report details
  const handleViewReport = (report: ReportType) => {
    setSelectedReport(report)
  }

  // Category and status update in place so the next action is one click away;
  // assignment closes the modal because the schedule changes below the fold.
  // The overview cards read /api/statistics, so ticket changes must invalidate
  // it too — otherwise "Resolved this month" keeps showing the pre-change count.
  const refreshAfterChange = () => {
    refetch()
    queryClient.invalidateQueries({ queryKey: ['statistics'] })
  }

  const handleCategoryChanged = (category: string) => {
    setSelectedReport((current) =>
      current ? { ...current, category: category as ReportType['category'] } : current
    )
    refreshAfterChange()
  }

  const handleStatusChanged = (status: ReportType['status']) => {
    setSelectedReport((current) => (current ? { ...current, status } : current))
    refreshAfterChange()
  }

  const handleAssigned = () => {
    setSelectedReport(null)
    refreshAfterChange()
  }

  // Helper function to get status badge styles
  const getStatusBadgeClass = (status: string): string =>
    STATUS_META[status as keyof typeof STATUS_META]?.badgeClass ??
    'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'

  // Helper function to get priority badge styles
  const getPriorityBadgeClass = (priority: Priority): string => {
    switch (priority) {
      case 'URGENT':
        return 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200'
      case 'HIGH':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
      case 'MEDIUM':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
    }
  }

  return (
    <AppShell
      nav={NAV}
      active={activeTab}
      onSelect={(id) => {
        setQueueFilter('ALL')
        setActiveTab(id)
      }}
      title="GSO Dashboard"
      subtitle={`General Services Office · ${session?.user?.name ?? 'Staff'}`}
    >
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">


          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Error Alert */}
            {error && (
              <Card className="border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800">
                <CardContent className="flex items-center gap-4 py-4">
                  <AlertTriangle className="w-8 h-8 text-red-500" />
                  <div>
                    <h3 className="font-semibold text-red-800 dark:text-red-400">Error Loading Reports</h3>
                    <p className="text-red-700 dark:text-red-300 text-sm">
                      {error instanceof Error ? error.message : 'An unexpected error occurred'}
                    </p>
                    <p className="text-red-600 dark:text-red-400 text-xs mt-1">
                      Try refreshing the page or contact support if the problem persists.
                    </p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Urgent reports: clicking the banner opens the queue narrowed to
                those tickets, so "immediate attention" is one click from a list. */}
            {urgentReports.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setQueueFilter('URGENT')
                  setActiveTab('queue')
                }}
                className="w-full rounded-2xl text-left"
                aria-label={`View ${urgentReports.length} urgent reports`}
              >
                <Card className="border-red-200 bg-red-50 transition-colors hover:bg-red-100 dark:bg-red-950/20 dark:border-red-800 dark:hover:bg-red-950/40">
                  <CardContent className="flex items-center gap-4 py-4">
                    <AlertTriangle className="w-8 h-8 shrink-0 text-red-500" />
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold text-red-800 dark:text-red-400">Urgent Reports in Queue</h3>
                      <p className="text-red-700 dark:text-red-300">{urgentReports.length} urgent report(s) need immediate attention</p>
                    </div>
                    <span className="shrink-0 text-sm font-medium text-red-700 dark:text-red-300">
                      View urgent reports →
                    </span>
                  </CardContent>
                </Card>
              </button>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard label="Total Reports" value={stats?.totalReports || reports.length} caption="All time" icon={FileText} loading={isLoading} />

              <StatCard label="Pending Action" value={newReports.length} caption="Needs attention" icon={ArrowDownToLine} tone="pending" loading={isLoading} />

              <StatCard label="In Progress" value={inProgress.length} caption="Being worked on" icon={Wrench} tone="pending" loading={isLoading} />

              <StatCard
                label="Resolved"
                value={resolvedReports.length}
                caption={`This month: ${stats?.resolvedThisMonth || 0}`}
                icon={CheckCircle}
                tone="resolved"
                loading={isLoading}
              />
            </div>

            {/* Pending Reports List */}
            {newReports.length > 0 && (
              <div className="rounded-2xl border border-[#e7e8e1] bg-white p-5 shadow-[0_1px_2px_rgba(16,24,16,0.04)] dark:border-white/10 dark:bg-[#262626]">
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div>
                    <h3 className="flex items-center gap-2 font-semibold text-[#16241a] dark:text-[#ededed]">
                      <Clock className="h-4 w-4 text-[#b3812a]" />
                      Pending Reports
                    </h3>
                    <p className="text-sm text-[#6a7568] dark:text-[#a1a1a1]">
                      Reports waiting for GSO action
                    </p>
                  </div>
                  {newReports.length > 5 && (
                    <button
                      type="button"
                      onClick={() => setActiveTab('queue')}
                      className="shrink-0 text-sm font-medium text-[#2f6b3f] hover:underline dark:text-[#8ed49b]"
                    >
                      View all {newReports.length}
                    </button>
                  )}
                </div>

                <ul className="divide-y divide-[#eef0e8] dark:divide-white/5">
                  {newReports.slice(0, 5).map((report: ReportType) => (
                    <li key={report.id}>
                      <button
                        type="button"
                        onClick={() => handleViewReport(report)}
                        className="flex w-full items-center gap-2 py-2.5 text-left transition-colors hover:bg-[#fafbf7] dark:hover:bg-white/5"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-[#1d2b1f] dark:text-[#ededed]">
                            {report.title}
                          </span>
                          <span className="mt-0.5 block truncate font-mono text-[11.5px] text-[#8b948a]">
                            {report.ticketNumber} · {report.department?.code ?? ''}
                          </span>
                        </span>
                        <PriorityBadge priority={report.priority} className="hidden sm:inline-flex" />
                        <StatusPill status={report.status} />
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Reports by Department & Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Reports by College</CardTitle>
                </CardHeader>
                <CardContent>
                  {stats?.reportsByDepartment?.length > 0 ? (
                    <div className="space-y-2">
                      {stats.reportsByDepartment.slice(0, 6).map((dept: { department: string; count: number }) => (
                        <div key={dept.department} className="flex justify-between items-center">
                          <span className="text-sm">{dept.department}</span>
                          <Badge variant="secondary">{dept.count}</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No data available</p>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>Reports by Status</CardTitle>
                </CardHeader>
                <CardContent>
                  {stats?.reportsByStatus && Object.keys(stats.reportsByStatus).length > 0 ? (
                    <div className="space-y-2">
                      {Object.entries(stats.reportsByStatus).map(([status, count]) => (
                        <div key={status} className="flex justify-between items-center">
                          <span className="text-sm">{status.replace(/_/g, ' ')}</span>
                          <Badge variant="secondary">{count as number}</Badge>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground text-center py-4">No data available</p>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Queue Tab */}
          <TabsContent value="queue" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>{queueFilter === 'URGENT' ? 'Urgent Reports' : 'Work Queue'}</CardTitle>
                <CardDescription>
                  {queueFilter === 'URGENT'
                    ? 'Tickets escalated to urgent priority'
                    : 'Reports waiting for GSO action'}
                </CardDescription>
              </CardHeader>
              <CardContent>
                {queueFilter === 'URGENT' && (
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm dark:border-red-800 dark:bg-red-950/20">
                    <span className="flex items-center gap-2 font-medium text-red-800 dark:text-red-300">
                      <AlertTriangle className="h-4 w-4" /> Showing urgent reports only
                    </span>
                    <button
                      type="button"
                      onClick={() => setQueueFilter('ALL')}
                      className="font-medium text-red-700 underline-offset-2 hover:underline dark:text-red-300"
                    >
                      Show full queue
                    </button>
                  </div>
                )}
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : (queueFilter === 'URGENT' ? urgentReports : newReports).length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
                    <p className="text-muted-foreground">
                      {queueFilter === 'URGENT' ? 'No urgent reports right now.' : 'Queue is empty! Great job!'}
                    </p>
                  </div>
                ) : (
                  <ReportsTable
                    reports={queueFilter === 'URGENT' ? urgentReports : newReports}
                    onView={handleViewReport}
                  />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Active Tab */}
          <TabsContent value="active" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Active Jobs</CardTitle>
                <CardDescription>Reports currently being worked on</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : inProgress.length === 0 ? (
                  <div className="text-center py-8">
                    <Wrench className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No active jobs</p>
                  </div>
                ) : (
                  <ReportsTable reports={inProgress} onView={handleViewReport} />
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            {stats ? (
              <AnalyticsCharts statistics={stats} />
            ) : (
              <div className="flex justify-center py-12">
                <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
              </div>
            )}

            {/* Transaction History */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <History className="w-5 h-5" />
                  Transaction History
                </CardTitle>
                <CardDescription>All reports with their current status</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : reports.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">No transactions yet</p>
                ) : (
                  <div className="space-y-2 max-h-96 overflow-y-auto">
                    {(reports || []).map((report: ReportType) => (
                      <div 
                        key={report.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-3 rounded-lg border bg-card hover:bg-muted/50 cursor-pointer transition-colors"
                        onClick={() => handleViewReport(report)}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                          {/* Ticket Number */}
                          <span className="font-mono text-sm font-medium text-primary">
                            {report.ticketNumber}
                          </span>
                          
                          {/* Department */}
                          <div className="flex items-center gap-1 text-sm text-muted-foreground">
                            <Building2 className="w-3.5 h-3.5" />
                            <span>{report.department.name}</span>
                          </div>
                          
                          {/* Category */}
                          <Badge variant="outline" className="w-fit text-xs">
                            {report.category}
                          </Badge>
                          
                          {/* Priority */}
                          <Badge 
                            className={`w-fit text-xs ${getPriorityBadgeClass(report.priority)}`}
                          >
                            {report.priority}
                          </Badge>
                        </div>
                        
                        {/* Status */}
                        <div className="flex items-center gap-2">
                          <Badge 
                            className={`text-xs ${getStatusBadgeClass(report.status)}`}
                          >
                            {report.status.replace(/_/g, ' ')}
                          </Badge>
                          <Eye className="w-4 h-4 text-muted-foreground" />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Personnel Tab */}
          <TabsContent value="personnel" className="space-y-4">
            <PersonnelManagement />
          </TabsContent>
        </Tabs>

      <TicketDetailsModal
        report={selectedReport}
        open={!!selectedReport}
        onOpenChange={(open) => !open && setSelectedReport(null)}
        categoryControl={
          selectedReport ? (
            <CategorySelect report={selectedReport} onSaved={handleCategoryChanged} />
          ) : undefined
        }
        actions={
          selectedReport ? (
            <TicketManageFooter
              report={selectedReport}
              onStatusChanged={handleStatusChanged}
              onAssigned={handleAssigned}
            />
          ) : undefined
        }
      />
    </AppShell>
  )
}
