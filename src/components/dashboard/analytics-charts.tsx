'use client'

import { useRef, useState } from 'react'
import { useTheme } from 'next-themes'
import { useSession } from 'next-auth/react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Cell,
  Area,
  AreaChart,
  Legend
} from 'recharts'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegendContent,
  type ChartConfig
} from '@/components/ui/chart'
import { STATUS_META, CATEGORY_META, UNCATEGORIZED_META } from '@/lib/report-meta'
import { CHART_GREEN, CHART_BLUE, CHART_GOOD, CHART_GRID, CHART_MUTED } from '@/lib/chart-palette'
import { downloadAnalyticsPdf } from '@/lib/pdf-export'
import { useToast } from '@/hooks/use-toast'
import { FileText, CheckCircle2, Activity, Clock, Download, Loader2, type LucideIcon } from 'lucide-react'
import type { ReportStatus, Category } from '@prisma/client'

export interface AnalyticsStatistics {
  totalReports: number
  reportsByStatus: Record<string, number>
  reportsByCategory: Record<string, number>
  reportsByDepartment: { department: string; count: number }[]
  avgResolutionTime: number
  dailyVolume?: { date: string; count: number }[]
  monthlyVolume?: { month: string; count: number; resolved: number }[]
  biMonthlyVolume?: { period: string; count: number; resolved: number }[]
}

interface AnalyticsChartsProps {
  statistics: AnalyticsStatistics
  showStatTiles?: boolean
}

export function AnalyticsCharts({ statistics, showStatTiles = true }: AnalyticsChartsProps) {
  const { resolvedTheme } = useTheme()
  const { data: session } = useSession()
  const { toast } = useToast()
  const chartsRef = useRef<HTMLDivElement>(null)
  const [isExporting, setIsExporting] = useState(false)
  const isDark = resolvedTheme === 'dark'
  const green = isDark ? CHART_GREEN.dark : CHART_GREEN.light
  const blue = isDark ? CHART_BLUE.dark : CHART_BLUE.light
  const good = isDark ? CHART_GOOD.dark : CHART_GOOD.light
  const grid = isDark ? CHART_GRID.dark : CHART_GRID.light
  const muted = isDark ? CHART_MUTED.dark : CHART_MUTED.light

  const byStatus = statistics.reportsByStatus ?? {}
  const totalReports = statistics.totalReports ?? 0
  const resolvedCount = (byStatus.RESOLVED ?? 0) + (byStatus.CLOSED ?? 0)
  const rejectedCount = byStatus.REJECTED ?? 0
  const openCount = Math.max(0, totalReports - resolvedCount - rejectedCount)

  const statusData = (Object.keys(STATUS_META) as ReportStatus[]).map((status) => ({
    status,
    label: STATUS_META[status].label,
    count: byStatus[status] ?? 0,
    fill: STATUS_META[status].chartHex
  }))

  const departmentData = [...(statistics.reportsByDepartment ?? [])].sort((a, b) => b.count - a.count)

  const categoryData = [
    ...(Object.keys(CATEGORY_META) as Category[]).map((category) => ({
      category,
      label: CATEGORY_META[category].label,
      count: statistics.reportsByCategory?.[category] ?? 0,
      fill: blue
    })),
    {
      category: 'UNCATEGORIZED' as const,
      label: UNCATEGORIZED_META.label,
      count: statistics.reportsByCategory?.null ?? 0,
      fill: muted
    }
  ].sort((a, b) => b.count - a.count)

  const countConfig: ChartConfig = { count: { label: 'Requests' } }
  const biMonthlyConfig: ChartConfig = {
    count: { label: 'Total', color: blue },
    resolved: { label: 'Resolved', color: good }
  }

  const handleDownloadPdf = async () => {
    if (!chartsRef.current) return
    setIsExporting(true)
    try {
      await downloadAnalyticsPdf(chartsRef.current, statistics, {
        generatedBy: session?.user?.name ?? 'Unknown user',
        generatedByRole: session?.user?.role ?? ''
      })
    } catch (error) {
      console.error('Failed to export analytics PDF:', error)
      toast({
        title: 'Export failed',
        description: 'Could not generate the PDF. Please try again.',
        variant: 'destructive'
      })
    } finally {
      setIsExporting(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-end">
        <Button onClick={handleDownloadPdf} disabled={isExporting} size="sm">
          {isExporting ? (
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
          ) : (
            <Download className="w-4 h-4 mr-2" />
          )}
          {isExporting ? 'Generating PDF…' : 'Download PDF Report'}
        </Button>
      </div>

      {showStatTiles && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <StatTile icon={FileText} label="Total requests" value={totalReports} />
          <StatTile icon={CheckCircle2} label="Resolved" value={resolvedCount} accent="text-green-600" />
          <StatTile icon={Activity} label="Open / in progress" value={openCount} accent="text-blue-600" />
          <StatTile icon={Clock} label="Avg. resolution time" value={`${statistics.avgResolutionTime ?? 0}h`} />
        </div>
      )}

      <div ref={chartsRef} className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-pdf-chart="daily-volume">
          <CardHeader>
            <CardTitle>Requests per day</CardTitle>
            <CardDescription>Last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={countConfig} className="h-64 w-full">
              <AreaChart data={statistics.dailyVolume ?? []} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis
                  dataKey="date"
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v) => new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  interval={Math.max(0, Math.ceil((statistics.dailyVolume?.length ?? 30) / 6) - 1)}
                />
                <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <ChartTooltip
                  content={
                    <ChartTooltipContent
                      labelFormatter={(v) =>
                        new Date(v).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
                      }
                    />
                  }
                />
                <Area type="monotone" dataKey="count" stroke={green} fill={green} fillOpacity={0.1} strokeWidth={2} />
              </AreaChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card data-pdf-chart="monthly-volume">
          <CardHeader>
            <CardTitle>Requests per month</CardTitle>
            <CardDescription>Last 6 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={countConfig} className="h-64 w-full">
              <BarChart data={statistics.monthlyVolume ?? []} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="month" tickLine={false} axisLine={false} tick={{ fontSize: 11 }} />
                <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill={green} radius={[4, 4, 0, 0]} maxBarSize={28} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-pdf-chart="status-breakdown">
          <CardHeader>
            <CardTitle>Status breakdown</CardTitle>
            <CardDescription>Where every request sits right now</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={countConfig} className="h-72 w-full">
              <BarChart data={statusData} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={grid} />
                <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={112} tick={{ fontSize: 12 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={20}>
                  {statusData.map((entry) => (
                    <Cell key={entry.status} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card data-pdf-chart="bi-monthly-summary">
          <CardHeader>
            <CardTitle>Bi-monthly summary</CardTitle>
            <CardDescription>Total vs. resolved, last 12 months</CardDescription>
          </CardHeader>
          <CardContent>
            <ChartContainer config={biMonthlyConfig} className="h-72 w-full">
              <BarChart data={statistics.biMonthlyVolume ?? []} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="period" tickLine={false} axisLine={false} tick={{ fontSize: 10 }} />
                <YAxis tickLine={false} axisLine={false} width={28} allowDecimals={false} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Legend content={<ChartLegendContent />} />
                <Bar dataKey="count" name="Total" fill={blue} radius={[4, 4, 0, 0]} maxBarSize={16} />
                <Bar dataKey="resolved" name="Resolved" fill={good} radius={[4, 4, 0, 0]} maxBarSize={16} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card data-pdf-chart="by-department">
          <CardHeader>
            <CardTitle>Requests by department</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={countConfig} className="h-72 w-full">
              <BarChart data={departmentData} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={grid} />
                <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis
                  type="category"
                  dataKey="department"
                  tickLine={false}
                  axisLine={false}
                  width={140}
                  tick={{ fontSize: 11 }}
                  tickFormatter={(v: string) => (v.length > 20 ? `${v.slice(0, 19)}…` : v)}
                />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" fill={blue} radius={[0, 4, 4, 0]} maxBarSize={20} />
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>

        <Card data-pdf-chart="by-category">
          <CardHeader>
            <CardTitle>Requests by category</CardTitle>
          </CardHeader>
          <CardContent>
            <ChartContainer config={countConfig} className="h-72 w-full">
              <BarChart data={categoryData} layout="vertical" margin={{ left: 8, right: 24, top: 8, bottom: 0 }}>
                <CartesianGrid horizontal={false} stroke={grid} />
                <XAxis type="number" tickLine={false} axisLine={false} allowDecimals={false} />
                <YAxis type="category" dataKey="label" tickLine={false} axisLine={false} width={100} tick={{ fontSize: 12 }} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={20}>
                  {categoryData.map((entry) => (
                    <Cell key={entry.category} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          </CardContent>
        </Card>
      </div>
      </div>
    </div>
  )
}

function StatTile({
  icon: Icon,
  label,
  value,
  accent
}: {
  icon: LucideIcon
  label: string
  value: string | number
  accent?: string
}) {
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between gap-2">
          <div>
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className={`text-3xl font-semibold mt-1 ${accent ?? ''}`}>{value}</p>
          </div>
          <Icon className={`w-8 h-8 shrink-0 opacity-70 ${accent ?? 'text-muted-foreground'}`} />
        </div>
      </CardContent>
    </Card>
  )
}
