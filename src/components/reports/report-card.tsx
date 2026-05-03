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
import { formatDistanceToNow } from 'date-fns'

// Define types locally for client-side use
type ReportStatus = 'SUBMITTED' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED' | 'CLOSED'
type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
type Category = 'ELECTRICAL' | 'PLUMBING' | 'STRUCTURAL' | 'CLEANING' | 'LANDSCAPING' | 'HVAC' | 'SAFETY' | 'OBSTRUCTION' | 'FURNITURE' | 'EQUIPMENT' | 'OTHER'

// Full report interface matching API response
interface Report {
  id: string
  ticketNumber: string
  title: string
  description: string
  category: Category
  priority: Priority
  status: ReportStatus
  isAnonymous: boolean
  building?: string | null
  room?: string | null
  floor?: string | null
  specificLocation?: string | null
  createdAt: string
  resolvedAt?: string | null
  department: {
    id: string
    name: string
    code: string
  }
  reporter?: {
    id: string
    name: string
    email: string
  } | null
  assignedTo?: {
    id: string
    name: string
  } | null
  statusHistory?: Array<{
    id: string
    status: ReportStatus
    notes?: string | null
    createdAt: string
    changedBy: { id: string; name: string; role: string }
  }>
  comments?: Array<{
    id: string
    content: string
    isInternal: boolean
    createdAt: string
    author: { id: string; name: string; role: string }
  }>
  feedback?: {
    id: string
    rating: number
    responseTime: number
    serviceQuality: number
    comment?: string | null
    createdAt: string
  } | null
}

interface ReportCardProps {
  report: Report
  onViewDetails: (report: Report) => void
}

// Simplified status colors - Direct to GSO workflow
const statusColors: Record<ReportStatus, string> = {
  SUBMITTED: 'bg-orange-100 text-orange-800',
  ACKNOWLEDGED: 'bg-cyan-100 text-cyan-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CLOSED: 'bg-gray-100 text-gray-600'
}

const statusLabels: Record<ReportStatus, string> = {
  SUBMITTED: 'Submitted',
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

export function ReportCard({ report, onViewDetails }: ReportCardProps) {
  const location = [
    report.building,
    report.floor,
    report.room
  ].filter(Boolean).join(', ')

  const handleClick = () => {
    console.log('[ReportCard] Card clicked:', report.ticketNumber)
    onViewDetails(report)
  }

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation()
    console.log('[ReportCard] View Details button clicked:', report.ticketNumber)
    onViewDetails(report)
  }

  return (
    <Card 
      className={`border-l-4 ${priorityColors[report.priority]} hover:shadow-md transition-shadow cursor-pointer`}
      onClick={handleClick}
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
            <span>{formatDistanceToNow(new Date(report.createdAt), { addSuffix: true })}</span>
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
            onClick={handleButtonClick}
          >
            <Eye className="w-4 h-4 mr-1" />
            View Details
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}