'use client'

import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { ScrollArea } from '@/components/ui/scroll-area'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { useSession } from 'next-auth/react'
import {
  Clock,
  MapPin,
  User,
  Building2,
  Send,
  MessageCircle,
  History,
  Loader2,
  Star
} from 'lucide-react'
import { FeedbackForm } from './feedback-form'
import { format } from 'date-fns'

// Define types locally for client-side use
type ReportStatus = 'SUBMITTED' | 'ACKNOWLEDGED' | 'IN_PROGRESS' | 'RESOLVED' | 'REJECTED' | 'CLOSED'
type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT'
type Category = 'ELECTRICAL' | 'PLUMBING' | 'STRUCTURAL' | 'CLEANING' | 'LANDSCAPING' | 'HVAC' | 'SAFETY' | 'OBSTRUCTION' | 'FURNITURE' | 'EQUIPMENT' | 'OTHER'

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
    changedBy: {
      id: string
      name: string
      role: string
    }
  }>
  comments?: Array<{
    id: string
    content: string
    isInternal: boolean
    createdAt: string
    author: {
      id: string
      name: string
      role: string
    }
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

interface ReportDetailProps {
  report: Report | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

// Status colors for badges
const statusColors: Record<ReportStatus, string> = {
  SUBMITTED: 'bg-orange-100 text-orange-800',
  ACKNOWLEDGED: 'bg-cyan-100 text-cyan-800',
  IN_PROGRESS: 'bg-blue-100 text-blue-800',
  RESOLVED: 'bg-green-100 text-green-800',
  REJECTED: 'bg-red-100 text-red-800',
  CLOSED: 'bg-gray-100 text-gray-600'
}

// User-friendly status labels
const statusLabels: Record<ReportStatus, string> = {
  SUBMITTED: 'New (Submitted)',
  ACKNOWLEDGED: 'Under Review',
  IN_PROGRESS: 'Ongoing',
  RESOLVED: 'Resolved',
  REJECTED: 'Rejected',
  CLOSED: 'Closed'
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

const priorityColors: Record<Priority, string> = {
  LOW: 'bg-gray-100 text-gray-800',
  MEDIUM: 'bg-yellow-100 text-yellow-800',
  HIGH: 'bg-orange-100 text-orange-800',
  URGENT: 'bg-red-100 text-red-800'
}

export function ReportDetail({ report, open, onOpenChange }: ReportDetailProps) {
  const { data: session } = useSession()
  const [comment, setComment] = useState('')
  const [selectedStatus, setSelectedStatus] = useState<ReportStatus | null>(null)
  const [statusNotes, setStatusNotes] = useState('')
  const queryClient = useQueryClient()

  // Debug logging
  console.log('[ReportDetail] Render - report:', report?.ticketNumber, 'open:', open)
  console.log('[ReportDetail] Session role:', session?.user?.role)

  // Fetch comments
  const { data: comments = [] } = useQuery({
    queryKey: ['comments', report?.id],
    queryFn: async () => {
      const response = await fetch(`/api/reports/${report?.id}/comments`)
      return response.json()
    },
    enabled: !!report?.id
  })

  // Add comment mutation
  const addCommentMutation = useMutation({
    mutationFn: async (content: string) => {
      const response = await fetch(`/api/reports/${report?.id}/comments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content })
      })
      return response.json()
    },
    onSuccess: () => {
      setComment('')
      queryClient.invalidateQueries({ queryKey: ['comments', report?.id] })
    }
  })

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ status, notes }: { status: ReportStatus; notes?: string }) => {
      console.log('[ReportDetail] Updating status to:', status, 'with notes:', notes)
      const response = await fetch(`/api/reports/${report?.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes })
      })
      const data = await response.json()
      console.log('[ReportDetail] Status update response:', data)
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update status')
      }
      return data
    },
    onSuccess: () => {
      setSelectedStatus(null)
      setStatusNotes('')
      queryClient.invalidateQueries({ queryKey: ['reports'] })
    },
    onError: (error) => {
      console.error('[ReportDetail] Status update error:', error)
      alert('Failed to update status: ' + (error instanceof Error ? error.message : 'Unknown error'))
    }
  })

  if (!report) return null

  // Only GSO and ADMIN can update status
  const canUpdateStatus = session?.user?.role === 'GSO_STAFF' || 
                          session?.user?.role === 'ADMIN'

  console.log('[ReportDetail] canUpdateStatus:', canUpdateStatus)

  // Status options for GSO with user-friendly labels
  const availableStatuses: { value: ReportStatus; label: string }[] = 
    session?.user?.role === 'GSO_STAFF' || session?.user?.role === 'ADMIN'
      ? [
          { value: 'ACKNOWLEDGED', label: '👁️ Under Review' },
          { value: 'IN_PROGRESS', label: '🔧 Ongoing' },
          { value: 'RESOLVED', label: '✅ Resolved' },
          { value: 'REJECTED', label: '❌ Rejected' },
          { value: 'CLOSED', label: '📁 Closed' }
        ]
      : []

  const location = [
    report.building,
    report.floor,
    report.room,
    report.specificLocation
  ].filter(Boolean).join(', ')

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground">
              {report.ticketNumber}
            </span>
            <Badge className={statusColors[report.status]}>
              {statusLabels[report.status]}
            </Badge>
            <Badge className={priorityColors[report.priority]}>
              {report.priority}
            </Badge>
          </div>
          <DialogTitle className="text-xl">{report.title}</DialogTitle>
          <DialogDescription>
            {categoryIcons[report.category]} {report.category.replace('_', ' ')}
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="max-h-[60vh] pr-4">
          <div className="space-y-6">
            {/* Report Details */}
            <div className="space-y-4">
              <div>
                <Label className="text-muted-foreground">Description</Label>
                <p className="mt-1 text-sm">{report.description}</p>
              </div>

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-muted-foreground" />
                  <span>{report.department.name}</span>
                </div>
                {location && (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-muted-foreground" />
                    <span>{location}</span>
                  </div>
                )}
                <div className="flex items-center gap-2">
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span>{report.isAnonymous ? 'Anonymous' : report.reporter?.name || 'Unknown'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span>{format(new Date(report.createdAt), 'PPpp')}</span>
                </div>
              </div>

              {report.assignedTo && (
                <div className="text-sm">
                  <Label className="text-muted-foreground">Assigned to</Label>
                  <span className="ml-2">{report.assignedTo.name}</span>
                </div>
              )}
            </div>

            <Separator />

            {/* Status Update Section - Only for GSO and Admin */}
            {canUpdateStatus && (
              <div className="space-y-4 bg-cyan-50 dark:bg-cyan-950 p-4 rounded-lg border border-cyan-200 dark:border-cyan-800">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4 text-cyan-600" />
                  <Label className="text-cyan-800 dark:text-cyan-200 font-semibold">Update Report Status</Label>
                </div>
                <p className="text-sm text-cyan-700 dark:text-cyan-300">
                  Current status: <Badge className={statusColors[report.status]}>{statusLabels[report.status]}</Badge>
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Select
                    value={selectedStatus || ''}
                    onValueChange={(value) => setSelectedStatus(value as ReportStatus)}
                  >
                    <SelectTrigger className="w-full sm:w-56">
                      <SelectValue placeholder="Select new status..." />
                    </SelectTrigger>
                    <SelectContent>
                      {availableStatuses.map((status) => (
                        <SelectItem key={status.value} value={status.value}>
                          {status.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => updateStatusMutation.mutate({ 
                      status: selectedStatus!, 
                      notes: statusNotes 
                    })}
                    disabled={!selectedStatus || updateStatusMutation.isPending}
                    className="bg-cyan-600 hover:bg-cyan-700"
                  >
                    {updateStatusMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin mr-2" />
                    ) : null}
                    Update Status
                  </Button>
                </div>
                <Textarea
                  placeholder="Add notes about this status change (optional)..."
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  className="min-h-20"
                />
              </div>
            )}

            <Separator />

            {/* Status History */}
            {report.statusHistory && report.statusHistory.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4" />
                  <Label>Status History</Label>
                </div>
                <div className="space-y-2">
                  {report.statusHistory.slice(0, 5).map((history) => (
                    <div key={history.id} className="flex items-start gap-2 text-sm p-2 bg-muted/50 rounded">
                      <Badge variant="outline" className={statusColors[history.status]}>
                        {statusLabels[history.status]}
                      </Badge>
                      <div className="flex-1">
                        <div className="flex justify-between">
                          <span className="text-muted-foreground">{history.changedBy.name}</span>
                          <span className="text-muted-foreground text-xs">
                            {format(new Date(history.createdAt), 'PPp')}
                          </span>
                        </div>
                        {history.notes && (
                          <p className="text-xs text-muted-foreground mt-1">{history.notes}</p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Separator />

            {/* Feedback Section for Resolved Reports */}
            {report.status === 'RESOLVED' && !report.isAnonymous && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                  <Label>Service Feedback</Label>
                </div>
                
                {report.feedback ? (
                  <div className="bg-muted p-4 rounded-lg space-y-3">
                    <p className="text-sm text-muted-foreground">Feedback submitted on {format(new Date(report.feedback.createdAt), 'PP')}</p>
                    <div className="grid grid-cols-3 gap-4">
                      <div className="text-center">
                        <div className="flex justify-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-5 h-5 ${
                                star <= report.feedback!.rating
                                  ? 'fill-yellow-400 text-yellow-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Overall</p>
                      </div>
                      <div className="text-center">
                        <div className="flex justify-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-5 h-5 ${
                                star <= report.feedback!.responseTime
                                  ? 'fill-yellow-400 text-yellow-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Response Time</p>
                      </div>
                      <div className="text-center">
                        <div className="flex justify-center gap-0.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <Star
                              key={star}
                              className={`w-5 h-5 ${
                                star <= report.feedback!.serviceQuality
                                  ? 'fill-yellow-400 text-yellow-400'
                                  : 'text-gray-300'
                              }`}
                            />
                          ))}
                        </div>
                        <p className="text-xs text-muted-foreground mt-1">Service Quality</p>
                      </div>
                    </div>
                    {report.feedback.comment && (
                      <div className="pt-2 border-t">
                        <p className="text-sm">{report.feedback.comment}</p>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="bg-muted/50 p-4 rounded-lg">
                    <p className="text-sm text-muted-foreground mb-3">
                      How satisfied were you with the GSO&apos;s handling of this report?
                    </p>
                    <FeedbackForm 
                      reportId={report.id} 
                      ticketNumber={report.ticketNumber}
                      onFeedbackSubmitted={() => {
                        queryClient.invalidateQueries({ queryKey: ['reports'] })
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            <Separator />

            {/* Comments Section */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <MessageCircle className="w-4 h-4" />
                <Label>Comments</Label>
              </div>

              <div className="space-y-3 max-h-48 overflow-y-auto">
                {comments.length === 0 ? (
                  <p className="text-sm text-muted-foreground text-center py-4">
                    No comments yet
                  </p>
                ) : (
                  comments.map((comment: { id: string; content: string; isInternal: boolean; createdAt: string; author: { id: string; name: string; role: string } }) => (
                    <div key={comment.id} className={`p-3 rounded-lg ${comment.isInternal ? 'bg-orange-50 border border-orange-200' : 'bg-muted'}`}>
                      <div className="flex justify-between items-start mb-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-sm">{comment.author.name}</span>
                          <span className="text-xs text-muted-foreground">({comment.author.role})</span>
                          {comment.isInternal && (
                            <Badge variant="outline" className="text-xs">Internal</Badge>
                          )}
                        </div>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(comment.createdAt), 'PPp')}
                        </span>
                      </div>
                      <p className="text-sm">{comment.content}</p>
                    </div>
                  ))
                )}
              </div>

              {/* Add Comment */}
              <div className="space-y-2">
                <Textarea
                  placeholder="Add a comment..."
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  className="min-h-20"
                />
                <Button
                  onClick={() => addCommentMutation.mutate(comment)}
                  disabled={!comment.trim() || addCommentMutation.isPending}
                  className="w-full"
                >
                  {addCommentMutation.isPending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Send className="w-4 h-4 mr-2" />
                      Add Comment
                    </>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}