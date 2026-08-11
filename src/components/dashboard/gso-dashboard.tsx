'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { ReportCard } from '@/components/reports/report-card'
import { ReportDetail } from '@/components/reports/report-detail'
import { PersonnelManagement } from '@/components/personnel/personnel-management'
import {
  FileText,
  Clock,
  CheckCircle,
  ArrowDownToLine,
  Wrench,
  AlertTriangle,
  Loader2,
  Search,
  BarChart3,
  TrendingUp,
  History,
  Building2,
  Eye,
  UserCog
} from 'lucide-react'
import { Priority } from '@prisma/client'
import { ReportType } from '@/types/report'

export function GSODashboard() {
  const { data: session, status } = useSession()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedReport, setSelectedReport] = useState<ReportType | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<string>('all')
  const [categoryFilter, setCategoryFilter] = useState<string>('all')

  // Fetch all reports
  const { data: reports = [], isLoading, error } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const response = await fetch('/api/reports', { credentials: 'include' })
      const data = await response.json()
      if (!response.ok) throw new Error(data?.error || `HTTP ${response.status}`)
      return data.reports || []
    },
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
  
  const resolvedReports = (reports || []).filter((r: ReportType) => r.status === 'RESOLVED')

  // Apply filters
  let filteredReports = reports || []
  if (searchQuery) {
    filteredReports = filteredReports.filter((r: ReportType) =>
      r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      r.ticketNumber.toLowerCase().includes(searchQuery.toLowerCase())
    )
  }
  if (statusFilter !== 'all') {
    filteredReports = filteredReports.filter((r: ReportType) => r.status === statusFilter)
  }
  if (categoryFilter !== 'all') {
    if (categoryFilter === 'UNASSIGNED') {
      filteredReports = filteredReports.filter((r: ReportType) => !r.category)
    } else {
      filteredReports = filteredReports.filter((r: ReportType) => r.category === categoryFilter)
    }
  }

  const categories = [
    { value: 'CARPENTRY', label: 'Carpentry' },
    { value: 'MASONRY', label: 'Masonry' },
    { value: 'PLUMBING', label: 'Plumbing' },
    { value: 'ELECTRICAL', label: 'Electrical' },
    { value: 'AUXILIARY', label: 'Auxiliary' },
    { value: 'UNASSIGNED', label: 'Unassigned' },
  ]

  // Handler for viewing report details
  const handleViewReport = (report: ReportType) => {
    setSelectedReport(report)
  }

  // Helper function to get status badge styles
  const getStatusBadgeClass = (status: string): string => {
    switch (status) {
      case 'RESOLVED':
        return 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200'
      case 'IN_PROGRESS':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200'
      case 'ACKNOWLEDGED':
        return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900 dark:text-cyan-200'
      case 'FORWARDED_TO_GSO':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200'
      case 'UNDER_REVIEW':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-200'
    }
  }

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
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold">GSO Dashboard</h1>
              <p className="text-muted-foreground">
                General Services Office • {session?.user?.name}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <div className="relative w-full sm:w-48">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="SUBMITTED">Submitted</SelectItem>
                  <SelectItem value="UNDER_REVIEW">Under Review</SelectItem>
                  <SelectItem value="FORWARDED_TO_GSO">Forwarded to GSO</SelectItem>
                  <SelectItem value="ACKNOWLEDGED">Acknowledged</SelectItem>
                  <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                  <SelectItem value="RESOLVED">Resolved</SelectItem>
                  <SelectItem value="REJECTED">Rejected</SelectItem>
                  <SelectItem value="CLOSED">Closed</SelectItem>
                </SelectContent>
              </Select>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger className="w-32">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All</SelectItem>
                  {categories.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="queue">
              Queue
              {newReports.length > 0 && (
                <Badge variant="destructive" className="ml-2">{newReports.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="active">Active</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="personnel">
              <UserCog className="w-4 h-4 mr-1 sm:mr-0" />
              <span className="hidden sm:inline">Personnel</span>
            </TabsTrigger>
          </TabsList>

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

            {/* Alert for Urgent Reports - Only show urgent reports in queue */}
            {urgentReports.length > 0 && (
              <Card className="border-red-200 bg-red-50 dark:bg-red-950/20 dark:border-red-800">
                <CardContent className="flex items-center gap-4 py-4">
                  <AlertTriangle className="w-8 h-8 text-red-500" />
                  <div>
                    <h3 className="font-semibold text-red-800 dark:text-red-400">Urgent Reports in Queue</h3>
                    <p className="text-red-700 dark:text-red-300">{urgentReports.length} urgent report(s) need immediate attention</p>
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Reports</CardDescription>
                  <CardTitle className="text-3xl">{stats?.totalReports || reports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <FileText className="w-4 h-4 mr-1" />
                    All time
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Pending Action</CardDescription>
                  <CardTitle className="text-3xl">{newReports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <ArrowDownToLine className="w-4 h-4 mr-1" />
                    Needs attention
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>In Progress</CardDescription>
                  <CardTitle className="text-3xl">{inProgress.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <Wrench className="w-4 h-4 mr-1" />
                    Being worked on
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Resolved</CardDescription>
                  <CardTitle className="text-3xl">{resolvedReports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <CheckCircle className="w-4 h-4 mr-1 text-green-500" />
                    This month: {stats?.resolvedThisMonth || 0}
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Pending Reports List */}
            {newReports.length > 0 && (
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Clock className="w-5 h-5 text-orange-500" />
                    Pending Reports
                  </CardTitle>
                  <CardDescription>Reports waiting for GSO action</CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="space-y-4">
                    {newReports.slice(0, 5).map((report: ReportType) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                    {newReports.length > 5 && (
                      <div className="text-center pt-2">
                        <button
                          onClick={() => setActiveTab('queue')}
                          className="text-sm text-primary hover:underline"
                        >
                          View all {newReports.length} pending reports →
                        </button>
                      </div>
                    )}
                  </div>
                </CardContent>
              </Card>
            )}

            {/* Reports by Department & Status */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle>Reports by Department</CardTitle>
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
                <CardTitle>Work Queue</CardTitle>
                <CardDescription>Reports waiting for GSO action</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : newReports.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
                    <p className="text-muted-foreground">Queue is empty! Great job!</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {newReports.map((report: ReportType) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                  </div>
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
                  <div className="space-y-4">
                    {inProgress.map((report: ReportType) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={handleViewReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Analytics Tab */}
          <TabsContent value="analytics" className="space-y-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <TrendingUp className="w-5 h-5" />
                    Performance Metrics
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Avg Resolution Time</span>
                    <span className="font-semibold">
                      {stats?.avgResolutionTime ? `${Math.round(stats.avgResolutionTime / 24)} days` : 'N/A'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Reports This Week</span>
                    <span className="font-semibold">{stats?.recentReports || 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Resolved This Month</span>
                    <span className="font-semibold">{stats?.resolvedThisMonth || 0}</span>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <BarChart3 className="w-5 h-5" />
                    Reports by Category
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {stats?.reportsByCategory && Object.keys(stats.reportsByCategory).length > 0 ? (
                    <div className="space-y-2">
                      {Object.entries(stats.reportsByCategory).map(([category, count]) => (
                        <div key={category} className="flex justify-between items-center">
                          <span className="text-sm">{category}</span>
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
      </main>

      {/* Report Detail Dialog */}
      <ReportDetail
        report={selectedReport}
        open={!!selectedReport}
        onOpenChange={(open) => !open && setSelectedReport(null)}
      />
    </div>
  )
}