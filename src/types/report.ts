import { Priority } from '@prisma/client'

// Full status union — includes statuses added to schema that may not yet be in the
// generated Prisma client until `prisma generate` is re-run after `prisma db push`.
export type ReportStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'FORWARDED_TO_GSO'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'RESOLVED'
  | 'REJECTED'
  | 'CLOSED'

export interface ReportType {
  id: string
  ticketNumber: string
  title: string
  description: string
  category: string | null
  priority: Priority
  status: ReportStatus
  isAnonymous: boolean
  building?: string | null
  room?: string | null
  floor?: string | null
  specificLocation?: string | null
  createdAt: string | Date
  resolvedAt?: string | Date | null
  estimatedResolution?: string | Date | null
  departmentId: string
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
  personnelAssignments?: Array<{
    id: string
    status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
    assignedAt: string | Date
    personnel: {
      id: string
      fullName: string
      position?: string | null
      specialization?: string
    }
  }>
  taskSchedules?: Array<{
    id: string
    startTime: string | Date
    endTime: string | Date
    status: 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED'
  }>
  documentUrl?: string | null
  images?: Array<{
    id: string
    url: string
    caption?: string | null
    createdAt: string | Date
  }>
  statusHistory?: Array<{
    id: string
    status: ReportStatus
    notes?: string | null
    createdAt: string | Date
    changedBy: { id: string; name: string; role: string }
  }>
  comments?: Array<{
    id: string
    content: string
    isInternal: boolean
    createdAt: string | Date
    author: { id: string; name: string; role: string }
  }>
  feedback?: {
    id: string
    rating: number
    responseTime: number
    serviceQuality: number
    comment?: string | null
    createdAt: string | Date
  } | null
}
