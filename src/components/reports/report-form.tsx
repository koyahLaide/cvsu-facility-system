'use client'

import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import { Alert, AlertDescription } from '@/components/ui/alert'
import type { Category, Priority } from '@prisma/client'
import { Loader2, Send, CheckCircle } from 'lucide-react'

const reportSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.enum(['ELECTRICAL', 'PLUMBING', 'STRUCTURAL', 'CLEANING', 'LANDSCAPING', 'HVAC', 'SAFETY', 'OBSTRUCTION', 'FURNITURE', 'EQUIPMENT', 'OTHER']),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
  departmentId: z.string().min(1, 'Please select a department'),
  building: z.string().optional(),
  room: z.string().optional(),
  floor: z.string().optional(),
  specificLocation: z.string().optional(),
  isAnonymous: z.boolean().optional(),
  reporterContact: z.string().optional()
})

type ReportFormData = z.infer<typeof reportSchema>

interface ReportFormProps {
  onSuccess?: () => void
}

export function ReportForm({ onSuccess }: ReportFormProps) {
  const [success, setSuccess] = useState(false)
  const [ticketNumber, setTicketNumber] = useState<string | null>(null)
  const [isAnonymous, setIsAnonymous] = useState(false)
  const queryClient = useQueryClient()

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments', {
        credentials: 'include'
      })
      return response.json()
    }
  })

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors }
  } = useForm<ReportFormData>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      category: 'OTHER',
      priority: 'MEDIUM'
    }
  })

  const createReportMutation = useMutation({
    mutationFn: async (data: ReportFormData) => {
      console.log('[ReportForm] Submitting report with data:', { ...data, hasDepartmentId: !!data.departmentId })

      // First check if we have a valid session
      const sessionCheck = await fetch('/api/auth/session', {
        credentials: 'include'
      })
      const sessionData = await sessionCheck.json()
      console.log('[ReportForm] Session check before submit:', sessionData)

      if (!sessionData?.user) {
        console.error('[ReportForm] No session found - user needs to login')
        throw new Error('You need to be logged in to submit a report. Please log in and try again.')
      }

      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(data)
      })

      const result = await response.json()
      console.log('[ReportForm] API response:', { status: response.status, result })

      if (!response.ok) {
        // Handle authentication errors specifically
        if (response.status === 401) {
          throw new Error('Your session has expired. Please log in again.')
        }
        
        // Build a detailed error message
        const errorParts = []
        if (result.error) errorParts.push(result.error)
        if (result.details) errorParts.push(result.details)
        if (result.type) errorParts.push(`Type: ${result.type}`)
        
        const errorMsg = errorParts.length > 0 
          ? errorParts.join(' - ') 
          : `Server error (${response.status})`
          
        console.error('[ReportForm] Report creation failed:', errorMsg, result)
        throw new Error(errorMsg)
      }
      return result
    },
    onSuccess: (data) => {
      setTicketNumber(data.ticketNumber)
      setSuccess(true)
      queryClient.invalidateQueries({ queryKey: ['reports'] })
      queryClient.invalidateQueries({ queryKey: ['statistics'] })
      queryClient.refetchQueries({ queryKey: ['reports'] })
      onSuccess?.()
    },
    onError: (error) => {
      console.error('Failed to create report:', error)
    }
  })

  const categories = [
    { value: 'ELECTRICAL', label: 'Electrical', icon: '⚡' },
    { value: 'PLUMBING', label: 'Plumbing', icon: '🚿' },
    { value: 'STRUCTURAL', label: 'Structural', icon: '🏗️' },
    { value: 'CLEANING', label: 'Cleaning', icon: '🧹' },
    { value: 'LANDSCAPING', label: 'Landscaping', icon: '🌳' },
    { value: 'HVAC', label: 'HVAC/Air Conditioning', icon: '❄️' },
    { value: 'SAFETY', label: 'Safety Hazard', icon: '⚠️' },
    { value: 'OBSTRUCTION', label: 'Obstruction', icon: '🚧' },
    { value: 'FURNITURE', label: 'Furniture', icon: '🪑' },
    { value: 'EQUIPMENT', label: 'Equipment', icon: '🔧' },
    { value: 'OTHER', label: 'Other', icon: '📋' }
  ]

  const priorities = [
    { value: 'LOW', label: 'Low', color: 'text-gray-500' },
    { value: 'MEDIUM', label: 'Medium', color: 'text-yellow-500' },
    { value: 'HIGH', label: 'High', color: 'text-orange-500' },
    { value: 'URGENT', label: 'Urgent', color: 'text-red-500' }
  ]

  const onSubmit = (data: ReportFormData) => {
    createReportMutation.mutate(data)
  }

  if (success && ticketNumber) {
    return (
      <Card className="w-full max-w-2xl mx-auto">
        <CardContent className="pt-6">
          <div className="text-center space-y-4">
            <div className="flex justify-center">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center">
                <CheckCircle className="w-8 h-8 text-green-600" />
              </div>
            </div>
            <h2 className="text-2xl font-bold text-green-600">Report Submitted Successfully!</h2>
            <p className="text-muted-foreground">
              Your report has been submitted and forwarded to the department.
            </p>
            <div className="bg-muted p-4 rounded-lg inline-block">
              <p className="text-sm text-muted-foreground">Your Ticket Number</p>
              <p className="text-2xl font-mono font-bold text-foreground">{ticketNumber}</p>
            </div>
            <p className="text-sm text-muted-foreground">
              Please save this ticket number to track your report status.
            </p>
            <Button onClick={() => {
              setSuccess(false)
              setTicketNumber(null)
            }}>
              Submit Another Report
            </Button>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="w-full max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Send className="w-5 h-5" />
          Submit a Maintenance Request
        </CardTitle>
        <CardDescription>
          Report facility issues, maintenance needs, or safety concerns
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          {createReportMutation.error && (
            <Alert variant="destructive">
              <AlertDescription>
                {createReportMutation.error instanceof Error 
                  ? createReportMutation.error.message 
                  : 'Failed to submit report. Please try again.'}
              </AlertDescription>
            </Alert>
          )}

          {/* Anonymous Option */}
          <div className="flex items-start space-x-3 p-4 bg-muted/50 rounded-lg">
            <Checkbox
              id="isAnonymous"
              checked={isAnonymous}
              onCheckedChange={(checked) => {
                setIsAnonymous(checked as boolean)
                setValue('isAnonymous', checked as boolean)
              }}
            />
            <div className="space-y-1">
              <Label htmlFor="isAnonymous" className="cursor-pointer">
                Submit Anonymously
              </Label>
              <p className="text-sm text-muted-foreground">
                Your identity will not be revealed to anyone. Your privacy is protected.
              </p>
            </div>
          </div>

          {isAnonymous && (
            <div className="space-y-2">
              <Label htmlFor="reporterContact">Contact (Optional)</Label>
              <Input
                id="reporterContact"
                placeholder="Email or phone for updates (optional)"
                {...register('reporterContact')}
              />
              <p className="text-xs text-muted-foreground">
                Provide contact info if you want to receive updates about your report.
              </p>
            </div>
          )}

          {/* Department */}
          <div className="space-y-2">
            <Label htmlFor="departmentId">Department *</Label>
            <Select onValueChange={(value) => setValue('departmentId', value)}>
              <SelectTrigger>
                <SelectValue placeholder="Select department where issue is located" />
              </SelectTrigger>
              <SelectContent>
                {departments.filter((d: { code: string }) => d.code !== 'GSO').map((dept: { id: string; name: string; code: string }) => (
                  <SelectItem key={dept.id} value={dept.id}>
                    {dept.name} ({dept.code})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.departmentId && (
              <p className="text-sm text-destructive">{errors.departmentId.message}</p>
            )}
          </div>

          {/* Title */}
          <div className="space-y-2">
            <Label htmlFor="title">Issue Title *</Label>
            <Input
              id="title"
              placeholder="Brief description of the issue"
              {...register('title')}
            />
            {errors.title && (
              <p className="text-sm text-destructive">{errors.title.message}</p>
            )}
          </div>

          {/* Category and Priority */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="category">Category *</Label>
              <Select onValueChange={(value) => setValue('category', value as Category)}>
                <SelectTrigger>
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value}>
                      {cat.icon} {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="priority">Priority</Label>
              <Select 
                defaultValue="MEDIUM"
                onValueChange={(value) => setValue('priority', value as Priority)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select priority" />
                </SelectTrigger>
                <SelectContent>
                  {priorities.map((pri) => (
                    <SelectItem key={pri.value} value={pri.value}>
                      <span className={pri.color}>{pri.label}</span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Location Details */}
          <div className="space-y-4">
            <Label>Location Details</Label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="building" className="text-sm text-muted-foreground">Building</Label>
                <Input
                  id="building"
                  placeholder="e.g., CEIT Bldg"
                  {...register('building')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="floor" className="text-sm text-muted-foreground">Floor</Label>
                <Input
                  id="floor"
                  placeholder="e.g., 2nd Floor"
                  {...register('floor')}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="room" className="text-sm text-muted-foreground">Room</Label>
                <Input
                  id="room"
                  placeholder="e.g., Room 201"
                  {...register('room')}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="specificLocation" className="text-sm text-muted-foreground">Specific Location</Label>
              <Input
                id="specificLocation"
                placeholder="e.g., Near the entrance, beside the water dispenser"
                {...register('specificLocation')}
              />
            </div>
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="description">Detailed Description *</Label>
            <Textarea
              id="description"
              placeholder="Please describe the issue in detail. Include any relevant information that would help address the problem."
              className="min-h-32"
              {...register('description')}
            />
            {errors.description && (
              <p className="text-sm text-destructive">{errors.description.message}</p>
            )}
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={createReportMutation.isPending}
          >
            {createReportMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting...
              </>
            ) : (
              <>
                <Send className="mr-2 h-4 w-4" />
                Submit Report
              </>
            )}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
