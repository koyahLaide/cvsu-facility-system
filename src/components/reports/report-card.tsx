'use client'

import { Card, CardContent, CardHeader } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { 
  Clock, 
  MapPin, 
  User, 
  Building2,
  Eye
} from 'lucide-react'
import { Priority } from '@prisma/client'
import { ReportType } from '@/types/report'
import { formatDistanceToNow } from 'date-fns'
import { STATUS_META, getCategoryMeta } from '@/lib/report-meta'

interface ReportCardProps {
  report: ReportType
  onViewDetails?: (report: ReportType) => void
  onClick?: () => void
}

const priorityColors: Record<Priority, string> = {
  LOW: 'border-l-gray-400',
  MEDIUM: 'border-l-yellow-500',
  HIGH: 'border-l-orange-500',
  URGENT: 'border-l-red-500 animate-pulse'
}

export function ReportCard({ report, onViewDetails, onClick }: ReportCardProps) {
  const location = [
    report.building,
    report.floor,
    report.room
  ].filter(Boolean).join(', ')

  const createdAt = typeof report.createdAt === 'string' 
    ? new Date(report.createdAt) 
    : report.createdAt

  return (
    <Card 
      className={`border-l-4 ${priorityColors[report.priority]} hover:shadow-md transition-shadow cursor-pointer`}
      onClick={() => onClick ? onClick() : onViewDetails?.(report)}
    >
      <CardHeader className="pb-2">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-mono text-muted-foreground">
                {report.ticketNumber}
              </span>
              <Badge variant="secondary" className={STATUS_META[report.status].badgeClass}>
                {STATUS_META[report.status].label}
              </Badge>
            </div>
            <h3 className="font-semibold text-lg line-clamp-1">{report.title}</h3>
          </div>
          <div className="text-muted-foreground" title={getCategoryMeta(report.category).label}>
            {(() => {
              const CategoryIcon = getCategoryMeta(report.category).icon
              return <CategoryIcon className="w-6 h-6" />
            })()}
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground line-clamp-2">
          {report.description}
        </p>

        <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
          <div className="flex items-center gap-1">
            <Building2 className="w-4 h-4" />
            <span>{report.department.code}</span>
          </div>
          
          {location && (
            <div className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              <span className="truncate max-w-32">{location}</span>
            </div>
          )}

          <div className="flex items-center gap-1">
            <Clock className="w-4 h-4" />
            <span>{formatDistanceToNow(createdAt, { addSuffix: true })}</span>
          </div>

          <div className="flex items-center gap-1">
            <User className="w-4 h-4" />
            <span>{report.reporter?.name || 'Unknown'}</span>
          </div>
        </div>

        <div className="flex justify-end pt-2">
          <Button 
            variant="ghost" 
            size="sm"
            onClick={(e) => {
              e.stopPropagation()
              onViewDetails?.(report)
            }}
          >
            <Eye className="w-4 h-4 mr-1" />
            View Details
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}