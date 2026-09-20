'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { ReportForm } from '@/components/reports/report-form'
import { ReportCard } from '@/components/reports/report-card'
import { ReportDetail } from '@/components/reports/report-detail'
import { FeedbackForm } from '@/components/reports/feedback-form'
import { Plus, FileText, Clock, CheckCircle, AlertCircle, Loader2, Star } from 'lucide-react'
import { ReportType } from '@/types/report'

export function StudentDashboard() {
  const { data: session } = useSession()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedReport, setSelectedReport] = useState<ReportType | null>(null)
  const [showReportForm, setShowReportForm] = useState(false)

  // Fetch user's reports
  const { data: reports = [], isLoading, refetch } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const response = await fetch('/api/reports', { credentials: 'include' })
      if (!response.ok) throw new Error('Failed to fetch reports')
      const data = await response.json()
      return data.reports || []
    },
    enabled: !!session?.user
  })

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      const response = await fetch('/api/statistics')
      return response.json()
    },
    enabled: !!session?.user
  })

  // Filter reports by status - Simplified workflow
  const pendingReports = reports.filter((r: ReportType) => 
    ['SUBMITTED', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(r.status)
  )
  const resolvedReports = reports.filter((r: ReportType) => r.status === 'RESOLVED')
  const awaitingFeedback = resolvedReports.filter((r: ReportType) => !r.feedback)

  // Get role display name
  const getRoleDisplayName = () => {
    switch (session?.user?.role) {
      case 'STUDENT':
        return 'Student Dashboard'
      case 'FACULTY':
        return 'Faculty Dashboard'
      default:
        return 'Dashboard'
    }
  }

  // Handle viewing report details
  const handleViewReport = (report: ReportType) => {
    setSelectedReport(report)
  }

  // Handle closing report details and refreshing
  const handleCloseDetail = (open: boolean) => {
    if (!open) {
      setSelectedReport(null)
      refetch()
    }
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold">{getRoleDisplayName()}</h1>
              <p className="text-muted-foreground">
                Welcome, {session?.user?.name}
              </p>
            </div>
            <Button onClick={() => setShowReportForm(!showReportForm)}>
              <Plus className="w-4 h-4 mr-2" />
              New Report
            </Button>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        {showReportForm ? (
          <div className="space-y-4">
            <Button variant="ghost" onClick={() => setShowReportForm(false)}>
              ← Back to Dashboard
            </Button>
            <ReportForm onSuccess={() => setShowReportForm(false)} />
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="flex w-full overflow-x-auto">
              <TabsTrigger value="overview" className="flex-1">Overview</TabsTrigger>
              <TabsTrigger value="reports" className="flex-1">My Reports</TabsTrigger>
              <TabsTrigger value="track" className="flex-1">Track</TabsTrigger>
            </TabsList>

            {/* Overview Tab */}
            <TabsContent value="overview" className="space-y-6">
              {/* Stats Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Total Reports</CardDescription>
                    <CardTitle className="text-3xl">{stats?.userReports || reports.length}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <FileText className="w-4 h-4 mr-1" />
                      Submitted reports
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Pending</CardDescription>
                    <CardTitle className="text-3xl">{pendingReports.length}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center text-sm text-muted-foreground">
                      <Clock className="w-4 h-4 mr-1" />
                      With GSO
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
                      Completed
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardDescription>Quick Action</CardDescription>
                  </CardHeader>
                  <CardContent>
                    <Button className="w-full" onClick={() => setShowReportForm(true)}>
                      <Plus className="w-4 h-4 mr-2" />
                      New Report
                    </Button>
                  </CardContent>
                </Card>
              </div>

              {/* Info Card */}
              <Card className="bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800">
                <CardContent className="py-4">
                  <p className="text-sm text-blue-800 dark:text-blue-200">
                    <strong>Note:</strong> Your reports are sent directly to the General Services Office (GSO) for processing. 
                    You can track the status of your reports in the Track tab.
                  </p>
                </CardContent>
              </Card>

              {/* Pending Feedback */}
              {awaitingFeedback.length > 0 && (
                <Card className="border-yellow-200 bg-yellow-50 dark:bg-yellow-950/20 dark:border-yellow-800">
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2 text-yellow-800 dark:text-yellow-300">
                      <Star className="w-5 h-5 fill-yellow-400 text-yellow-400" />
                      Rate Our Service
                    </CardTitle>
                    <CardDescription>
                      {awaitingFeedback.length} resolved report{awaitingFeedback.length > 1 ? 's' : ''} awaiting your feedback
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    {awaitingFeedback.map((report: ReportType) => (
                      <div key={report.id} className="space-y-2">
                        <p className="text-sm font-medium">
                          <span className="font-mono text-muted-foreground">{report.ticketNumber}</span>
                          {' — '}{report.title}
                        </p>
                        <FeedbackForm
                          reportId={report.id}
                          onSuccess={() => refetch()}
                        />
                      </div>
                    ))}
                  </CardContent>
                </Card>
              )}

              {/* Recent Reports */}
              <Card>
                <CardHeader>
                  <CardTitle>Recent Reports</CardTitle>
                  <CardDescription>Your latest maintenance requests</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : reports.length === 0 ? (
                    <div className="text-center py-8">
                      <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">No reports yet</p>
                      <Button className="mt-4" onClick={() => setShowReportForm(true)}>
                        Submit your first report
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {reports.slice(0, 5).map((report: ReportType) => (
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

            {/* Reports Tab */}
            <TabsContent value="reports" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>All My Reports</CardTitle>
                  <CardDescription>View and manage your submitted reports</CardDescription>
                </CardHeader>
                <CardContent>
                  {isLoading ? (
                    <div className="flex justify-center py-8">
                      <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                    </div>
                  ) : reports.length === 0 ? (
                    <div className="text-center py-8">
                      <AlertCircle className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                      <p className="text-muted-foreground">No reports yet</p>
                      <Button className="mt-4" onClick={() => setShowReportForm(true)}>
                        Submit your first report
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {reports.map((report: ReportType) => (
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

            {/* Track Tab */}
            <TabsContent value="track" className="space-y-6">
              <Card>
                <CardHeader>
                  <CardTitle>Track Your Reports</CardTitle>
                  <CardDescription>Monitor the progress of your maintenance requests</CardDescription>
                </CardHeader>
                <CardContent>
                  {pendingReports.length === 0 ? (
                    <div className="text-center py-8">
                      <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
                      <p className="text-muted-foreground">All reports are resolved!</p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {pendingReports.map((report: ReportType) => (
                        <Card key={report.id} className="p-4 cursor-pointer hover:bg-muted/50" onClick={() => handleViewReport(report)}>
                          <div className="flex justify-between items-start">
                            <div>
                              <p className="font-mono text-sm text-muted-foreground">
                                {report.ticketNumber}
                              </p>
                              <h4 className="font-semibold">{report.title}</h4>
                              <p className="text-sm text-muted-foreground mt-1">
                                {report.department.code} • {new Date(report.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                            <Badge>{report.status.replace('_', ' ')}</Badge>
                          </div>
                        </Card>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )}
      </main>

      {/* Report Detail Dialog */}
      <ReportDetail
        report={selectedReport}
        open={!!selectedReport}
        onOpenChange={handleCloseDetail}
      />
    </div>
  )
}