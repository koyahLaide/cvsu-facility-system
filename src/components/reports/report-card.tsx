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
import { Priority, Category } from '@prisma/client'
import { ReportType } from '@/types/report'
import { formatDistanceToNow } from 'date-fns'

interface ReportCardProps {
  report: ReportType
  onViewDetails?: (report: ReportType) => void
  onClick?: () => void
}

const statusColors: Record<string, string> = {
  SUBMITTED: 'bg-gray-100 text-gray-800',
  UNDER_REVIEW: 'bg-yellow-100 text-yellow-800',
  FORWARDED_TO_GSO: 'bg-orange-100 text-orange-800',
  ACKNOWLEDGED: 'bg-cyan-100 text-cyan-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CLOSED: 'bg-gray-100 text-gray-600'
}

const statusLabels: Record<string, string> = {
  SUBMITTED: 'Submitted',
  UNDER_REVIEW: 'Under Review',
  FORWARDED_TO_GSO: 'Forwarded to GSO',
  ACKNOWLEDGED: 'Acknowledged',
  IN_PROGRESS: 'In Progress',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  CLOSED: 'Closed'
}

const priorityColors: Record<Priority, string> = {
  LOW: 'border-l-gray-400',
  MEDIUM: 'border-l-yellow-500',
  HIGH: 'border-l-orange-500',
  URGENT: 'border-l-red-500 animate-pulse'
}

const categoryIcons: Record<Category, string> = {
  ELECTRICAL: '⚡',
  PLUMBING: '🚿',
  STRUCTURAL: '🏗️',
  CLEANING: '🧹',
  LANDSCAPING: '🌳',
  HVAC: '❄️',
  SAFETY: '⚠️',
  OBSTRUCTION: '🚧',
  FURNITURE: '🪑',
  EQUIPMENT: '🔧',
  OTHER: '📋'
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
              <Badge variant="secondary" className={statusColors[report.status]}>
                {statusLabels[report.status]}
              </Badge>
            </div>
            <h3 className="font-semibold text-lg line-clamp-1">{report.title}</h3>
          </div>
          <div className="text-2xl">
            {categoryIcons[report.category]}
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
            <span>{report.isAnonymous ? 'Anonymous' : report.reporter?.name || 'Unknown'}</span>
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