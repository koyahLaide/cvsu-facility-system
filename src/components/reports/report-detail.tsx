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
  Download,
  Eye,
  MapPin,
  User,
  Building2,
  Send,
  MessageCircle,
  History,
  Loader2,
  Star,
  FileText,
  ImageIcon
} from 'lucide-react'
import { documentDownloadUrl, documentFileName } from '@/lib/file-name'
import { Priority } from '@prisma/client'
import { format } from 'date-fns'
import { ReportType } from '@/types/report'
import { FeedbackForm } from '@/components/reports/feedback-form'
import { PersonnelAssignment } from '@/components/personnel/personnel-assignment'
import { STATUS_META, CATEGORY_META, getCategoryMeta } from '@/lib/report-meta'

interface ReportDetailProps {
  report: ReportType | null
  open: boolean
  onOpenChange: (open: boolean) => void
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
  const [selectedStatus, setSelectedStatus] = useState<string | null>(null)
  const [statusNotes, setStatusNotes] = useState('')
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null)
  const queryClient = useQueryClient()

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

  // Update category mutation (GSO/ADMIN only)
  const updateCategoryMutation = useMutation({
    mutationFn: async (category: string) => {
      const response = await fetch(`/api/reports/${report?.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ category })
      })
      return response.json()
    },
    onSuccess: () => {
      setSelectedCategory(null)
      queryClient.invalidateQueries({ queryKey: ['reports'] })
    }
  })

  // Update status mutation
  const updateStatusMutation = useMutation({
    mutationFn: async ({ status, notes }: { status: string; notes?: string }) => {
      const response = await fetch(`/api/reports/${report?.id}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, notes })
      })
      return response.json()
    },
    onSuccess: () => {
      setSelectedStatus(null)
      setStatusNotes('')
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      // Resolving/rejecting a report closes its task schedule server-side;
      // refresh the personnel views so the list and schedule agree.
      queryClient.invalidateQueries({ queryKey: ['personnel'] })
      queryClient.invalidateQueries({ queryKey: ['personnel-schedule'] })
    }
  })

  if (!report) return null

  const userRole = session?.user?.role as string | undefined
  const canUpdateStatus = userRole === 'FACULTY' || userRole === 'GSO_STAFF' || userRole === 'ADMIN'

  const availableStatuses: string[] = userRole === 'FACULTY'
    ? ['UNDER_REVIEW', 'FORWARDED_TO_GSO']
    : userRole === 'GSO_STAFF' || userRole === 'ADMIN'
    ? ['ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED', 'REJECTED', 'CLOSED']
    : []

  const location = [
    report.building,
    report.floor,
    report.room,
    report.specificLocation
  ].filter(Boolean).join(', ')

  const createdAt = typeof report.createdAt === 'string' 
    ? new Date(report.createdAt) 
    : report.createdAt

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh]">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <span className="text-sm font-mono text-muted-foreground">
              {report.ticketNumber}
            </span>
            <Badge className={STATUS_META[report.status].badgeClass}>
              {STATUS_META[report.status].label}
            </Badge>
            <Badge className={priorityColors[report.priority]}>
              {report.priority}
            </Badge>
          </div>
          <DialogTitle className="text-xl">{report.title}</DialogTitle>
          <DialogDescription className="flex items-center gap-1.5">
            {report.category ? (
              <>
                {(() => {
                  const CategoryIcon = getCategoryMeta(report.category).icon
                  return <CategoryIcon className="w-4 h-4" />
                })()}
                {getCategoryMeta(report.category).label}
              </>
            ) : (
              'Category not yet assigned'
            )}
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
                  <span>{report.reporter?.name || 'Unknown'}</span>
                </div>
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-muted-foreground" />
                  <span>{format(createdAt, 'PPpp')}</span>
                </div>
              </div>

              {report.assignedTo && (
                <div className="text-sm">
                  <Label className="text-muted-foreground">Assigned to</Label>
                  <span className="ml-2">{report.assignedTo.name}</span>
                </div>
              )}

              {/* Supporting Document */}
              {report.documentUrl && (
                <div className="space-y-1">
                  <Label className="text-muted-foreground flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" />
                    Supporting Document
                  </Label>
                  <div className="overflow-hidden rounded-lg border bg-muted/30">
                    <p
                      className="flex items-center gap-2 border-b px-3 py-2 text-sm font-medium"
                      title={documentFileName(report.documentUrl)}
                    >
                      <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
                      <span className="truncate">{documentFileName(report.documentUrl)}</span>
                    </p>
                    <div className="flex divide-x">
                      <a
                        href={report.documentUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-sm text-blue-600 hover:bg-muted hover:text-blue-800 dark:text-blue-400"
                      >
                        <Eye className="w-4 h-4" /> View
                      </a>
                      <a
                        href={documentDownloadUrl(report.documentUrl)}
                        className="flex flex-1 items-center justify-center gap-1.5 px-3 py-2 text-sm text-blue-600 hover:bg-muted hover:text-blue-800 dark:text-blue-400"
                      >
                        <Download className="w-4 h-4" /> Download
                      </a>
                    </div>
                  </div>
                </div>
              )}

              {/* Photos */}
              {report.images && report.images.length > 0 && (
                <div className="space-y-2">
                  <Label className="text-muted-foreground flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5" />
                    Photos
                  </Label>
                  <div className="grid grid-cols-2 gap-2">
                    {report.images.map((img) => (
                      <a
                        key={img.id}
                        href={img.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="block rounded-lg overflow-hidden border hover:opacity-90 transition-opacity"
                      >
                        <img
                          src={img.url}
                          alt={img.caption || 'Report photo'}
                          className="w-full h-36 object-cover"
                        />
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Separator />

            {/* Status Update Section — for faculty this is just review + forward
                to GSO, not a formal approval step, so it's labeled and worded
                to match what's actually happening instead of a generic
                "Update Status" control. */}
            {canUpdateStatus && availableStatuses.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  {userRole === 'FACULTY' ? <Send className="w-4 h-4" /> : <History className="w-4 h-4" />}
                  <Label>{userRole === 'FACULTY' ? 'Review & Forward to GSO' : 'Update Status'}</Label>
                </div>
                {userRole === 'FACULTY' && (
                  <p className="text-sm text-muted-foreground">
                    Mark this report as under review, then forward it to the General Services Office when it&apos;s ready for action.
                  </p>
                )}
                <div className="flex gap-2">
                  <Select
                    value={selectedStatus || ''}
                    onValueChange={(value) => setSelectedStatus(value)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select new status" />
                    </SelectTrigger>
                    <SelectContent>
                      {availableStatuses.map((status) => (
                        <SelectItem key={status} value={status}>
                          {STATUS_META[status as keyof typeof STATUS_META].label}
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
                  >
                    {updateStatusMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Update'
                    )}
                  </Button>
                </div>
                <Textarea
                  placeholder="Add notes (optional)"
                  value={statusNotes}
                  onChange={(e) => setStatusNotes(e.target.value)}
                  className="min-h-20"
                />
              </div>
            )}

            {/* Category Assignment — GSO/ADMIN only */}
            {(userRole === 'GSO_STAFF' || userRole === 'ADMIN') && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Label>Assign Category</Label>
                  {report.category && (
                    <Badge variant="outline" className="flex items-center gap-1.5">
                      {(() => {
                        const CategoryIcon = getCategoryMeta(report.category).icon
                        return <CategoryIcon className="w-3.5 h-3.5" />
                      })()}
                      {getCategoryMeta(report.category).label}
                    </Badge>
                  )}
                </div>
                <div className="flex gap-2">
                  <Select
                    value={selectedCategory || ''}
                    onValueChange={(v) => setSelectedCategory(v)}
                  >
                    <SelectTrigger className="w-48">
                      <SelectValue placeholder="Select category" />
                    </SelectTrigger>
                    <SelectContent>
                      {(Object.entries(CATEGORY_META) as [keyof typeof CATEGORY_META, typeof CATEGORY_META[keyof typeof CATEGORY_META]][]).map(([cat, meta]) => (
                        <SelectItem key={cat} value={cat} className="flex items-center gap-1.5">
                          <meta.icon className="w-3.5 h-3.5" />
                          {meta.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={() => updateCategoryMutation.mutate(selectedCategory!)}
                    disabled={!selectedCategory || updateCategoryMutation.isPending}
                  >
                    {updateCategoryMutation.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      'Assign'
                    )}
                  </Button>
                </div>
              </div>
            )}

            <Separator />
            <PersonnelAssignment
              reportId={report.id}
              reportTicketNumber={report.ticketNumber}
              reportTitle={report.title}
              reportCategory={report.category}
              reportStatus={report.status}
            />
            <Separator />

            {/* Status History */}
            {report.statusHistory && report.statusHistory.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <History className="w-4 h-4" />
                  <Label>Status History</Label>
                </div>
                <div className="space-y-2">
                  {report.statusHistory.slice(0, 5).map((history) => {
                    const histCreatedAt = typeof history.createdAt === 'string'
                      ? new Date(history.createdAt)
                      : history.createdAt
                    return (
                      <div key={history.id} className="flex items-start gap-2 text-sm p-2 bg-muted/50 rounded">
                        <Badge variant="outline" className={STATUS_META[history.status as keyof typeof STATUS_META].badgeClass}>
                          {STATUS_META[history.status as keyof typeof STATUS_META].label}
                        </Badge>
                        <div className="flex-1">
                          <div className="flex justify-between">
                            <span className="text-muted-foreground">{history.changedBy.name}</span>
                            <span className="text-muted-foreground text-xs">
                              {format(histCreatedAt, 'PPp')}
                            </span>
                          </div>
                          {history.notes && (
                            <p className="text-xs text-muted-foreground mt-1">{history.notes}</p>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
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
                  comments.map((comment: { id: string; content: string; isInternal: boolean; createdAt: string; author: { id: string; name: string; role: string } }) => {
                    const commentCreatedAt = typeof comment.createdAt === 'string'
                      ? new Date(comment.createdAt)
                      : comment.createdAt
                    return (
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
                            {format(commentCreatedAt, 'PPp')}
                          </span>
                        </div>
                        <p className="text-sm">{comment.content}</p>
                      </div>
                    )
                  })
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

            {/* Feedback display — shown to GSO/ADMIN/FACULTY when feedback exists */}
            {report.feedback && (userRole === 'GSO_STAFF' || userRole === 'ADMIN' || userRole === 'FACULTY') && (
              <>
                <Separator />
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Star className="w-4 h-4 fill-yellow-400 text-yellow-400" />
                    <Label>Student Feedback</Label>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    {[
                      { label: 'Overall', value: report.feedback.rating },
                      { label: 'Response Time', value: report.feedback.responseTime },
                      { label: 'Service Quality', value: report.feedback.serviceQuality }
                    ].map(({ label, value }) => (
                      <div key={label} className="bg-muted/50 rounded p-2 text-center">
                        <p className="text-xs text-muted-foreground">{label}</p>
                        <div className="flex justify-center gap-0.5 mt-1">
                          {[1,2,3,4,5].map((s) => (
                            <Star key={s} className={`w-3 h-3 ${s <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'}`} />
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                  {report.feedback.comment && (
                    <p className="text-sm text-muted-foreground italic">"{report.feedback.comment}"</p>
                  )}
                </div>
              </>
            )}

            {/* Feedback form — shown to reporter when resolved and no feedback yet */}
            {report.status === 'RESOLVED' &&
              !report.feedback &&
              session?.user?.id === report.reporter?.id && (
                <>
                  <Separator />
                  <FeedbackForm
                    reportId={report.id}
                    onSuccess={() => {
                      queryClient.invalidateQueries({ queryKey: ['reports'] })
                    }}
                  />
                </>
              )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  )
}