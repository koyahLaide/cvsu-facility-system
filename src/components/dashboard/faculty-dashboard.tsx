'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useSession } from 'next-auth/react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { ReportCard } from '@/components/reports/report-card'
import { ReportDetail } from '@/components/reports/report-detail'
import { FileText, Clock, CheckCircle, ArrowRightCircle, Loader2, Search } from 'lucide-react'
import { Report, ReportStatus } from '@prisma/client'

interface ReportWithRelations extends Report {
  department: { id: string; name: string; code: string }
  reporter?: { id: string; name: string; email: string } | null
  assignedTo?: { id: string; name: string } | null
}

export function FacultyDashboard() {
  const { data: session } = useSession()
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedReport, setSelectedReport] = useState<ReportWithRelations | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  // Fetch department reports
  const { data: reports = [], isLoading } = useQuery({
    queryKey: ['reports'],
    queryFn: async () => {
      const response = await fetch('/api/reports')
      return response.json()
    }
  })

  // Fetch statistics
  const { data: stats } = useQuery({
    queryKey: ['statistics'],
    queryFn: async () => {
      const response = await fetch('/api/statistics')
      return response.json()
    }
  })

  // Filter reports
  const newReports = reports.filter((r: ReportWithRelations) => r.status === 'SUBMITTED')
  const underReview = reports.filter((r: ReportWithRelations) => r.status === 'UNDER_REVIEW')
  const forwardedToGSO = reports.filter((r: ReportWithRelations) => r.status === 'FORWARDED_TO_GSO')
  const resolvedReports = reports.filter((r: ReportWithRelations) => r.status === 'RESOLVED')

  const filteredReports = searchQuery
    ? reports.filter((r: ReportWithRelations) =>
        r.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        r.ticketNumber.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : reports

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="bg-card border-b sticky top-0 z-10">
        <div className="container mx-auto px-4 py-4">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <h1 className="text-2xl font-bold">Professor Dashboard</h1>
              <p className="text-muted-foreground">
                {session?.user?.name} • {session?.user?.departmentId ? 'Department Reports' : 'All Reports'}
              </p>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search reports..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </div>
      </header>

      <main className="container mx-auto px-4 py-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="new">
              New
              {newReports.length > 0 && (
                <Badge variant="destructive" className="ml-2">{newReports.length}</Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="pending">Pending</TabsTrigger>
            <TabsTrigger value="forwarded">Forwarded</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Total Reports</CardDescription>
                  <CardTitle className="text-3xl">{stats?.departmentReports || reports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <FileText className="w-4 h-4 mr-1" />
                    In your department
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>New Reports</CardDescription>
                  <CardTitle className="text-3xl">{newReports.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <Clock className="w-4 h-4 mr-1" />
                    Awaiting review
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="pb-2">
                  <CardDescription>Forwarded</CardDescription>
                  <CardTitle className="text-3xl">{forwardedToGSO.length}</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex items-center text-sm text-muted-foreground">
                    <ArrowRightCircle className="w-4 h-4 mr-1" />
                    Sent to GSO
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
            </div>

            {/* Recent Reports */}
            <Card>
              <CardHeader>
                <CardTitle>Recent Reports</CardTitle>
                <CardDescription>Latest maintenance requests from your department</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : reports.length === 0 ? (
                  <div className="text-center py-8">
                    <FileText className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                    <p className="text-muted-foreground">No reports in your department</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredReports.slice(0, 5).map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={setSelectedReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* New Reports Tab */}
          <TabsContent value="new" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>New Reports</CardTitle>
                <CardDescription>Reports waiting for your review</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : newReports.length === 0 ? (
                  <div className="text-center py-8">
                    <CheckCircle className="w-12 h-12 mx-auto text-green-500 mb-4" />
                    <p className="text-muted-foreground">All caught up! No new reports.</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {newReports.map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={setSelectedReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Pending Tab */}
          <TabsContent value="pending" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Under Review</CardTitle>
                <CardDescription>Reports currently being reviewed</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : underReview.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No reports under review</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {underReview.map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={setSelectedReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Forwarded Tab */}
          <TabsContent value="forwarded" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Forwarded to GSO</CardTitle>
                <CardDescription>Reports sent to General Services Office</CardDescription>
              </CardHeader>
              <CardContent>
                {isLoading ? (
                  <div className="flex justify-center py-8">
                    <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
                  </div>
                ) : forwardedToGSO.length === 0 ? (
                  <div className="text-center py-8">
                    <p className="text-muted-foreground">No reports forwarded to GSO</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {forwardedToGSO.map((report: ReportWithRelations) => (
                      <ReportCard
                        key={report.id}
                        report={report}
                        onViewDetails={setSelectedReport}
                      />
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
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
