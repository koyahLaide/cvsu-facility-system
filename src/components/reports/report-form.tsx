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
import { Loader2, Send, CheckCircle, AlertCircle } from 'lucide-react'

// Define enums locally for client-side use
const CategoryValues = [
  'ELECTRICAL',
  'PLUMBING',
  'STRUCTURAL',
  'CLEANING',
  'LANDSCAPING',
  'HVAC',
  'SAFETY',
  'OBSTRUCTION',
  'FURNITURE',
  'EQUIPMENT',
  'OTHER'
] as const

const PriorityValues = ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] as const

type Category = typeof CategoryValues[number]
type Priority = typeof PriorityValues[number]

const reportSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
  category: z.enum(CategoryValues),
  priority: z.enum(PriorityValues).optional(),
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

  const { data: departments = [], isLoading: isLoadingDepartments, error: departmentsError } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments')
      if (!response.ok) {
        throw new Error('Failed to fetch departments')
      }
      return response.json()
    },
    staleTime: 5 * 60 * 1000 // Cache for 5 minutes
  })

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors }
  } = useForm<ReportFormData>({
    resolver: zodResolver(reportSchema),
    defaultValues: {
      title: '',
      description: '',
      category: 'OTHER',
      priority: 'MEDIUM',
      departmentId: '',
      building: '',
      room: '',
      floor: '',
      specificLocation: '',
      isAnonymous: false,
      reporterContact: ''
    }
  })

  // Watch form values for controlled selects
  const selectedCategory = watch('category')
  const selectedPriority = watch('priority')
  const selectedDepartment = watch('departmentId')

  const createReportMutation = useMutation({
    mutationFn: async (data: ReportFormData) => {
      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
      const result = await response.json()
      if (!response.ok) {
        throw new Error(result.error || result.details || 'Failed to create report')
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

  const categories: { value: Category; label: string; icon: string }[] = [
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

  const priorities: { value: Priority; label: string; color: string }[] = [
    { value: 'LOW', label: 'Low', color: 'text-gray-500' },
    { value: 'MEDIUM', label: 'Medium', color: 'text-yellow-500' },
    { value: 'HIGH', label: 'High', color: 'text-orange-500' },
    { value: 'URGENT', label: 'Urgent', color: 'text-red-500' }
  ]

  const onSubmit = (data: ReportFormData) => {
    createReportMutation.mutate(data)
  }

  // Filter out GSO from departments list
  const availableDepartments = departments.filter((d: { code: string }) => d.code !== 'GSO')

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
              Your report has been submitted and forwarded to the General Services Office.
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
            {departmentsError ? (
              <Alert variant="destructive">
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  Failed to load departments. Please refresh the page or contact support.
                </AlertDescription>
              </Alert>
            ) : isLoadingDepartments ? (
              <div className="flex items-center gap-2 p-3 border rounded-md bg-muted">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span className="text-sm text-muted-foreground">Loading departments...</span>
              </div>
            ) : availableDepartments.length === 0 ? (
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertDescription>
                  No departments available. Please contact the administrator.
                </AlertDescription>
              </Alert>
            ) : (
              <Select 
                value={selectedDepartment} 
                onValueChange={(value) => setValue('departmentId', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select department where issue is located" />
                </SelectTrigger>
                <SelectContent>
                  {availableDepartments.map((dept: { id: string; name: string; code: string }) => (
                    <SelectItem key={dept.id} value={dept.id}>
                      {dept.name} ({dept.code})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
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
              <Select 
                value={selectedCategory}
                onValueChange={(value) => setValue('category', value as Category)}
              >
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
                value={selectedPriority}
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
            disabled={createReportMutation.isPending || isLoadingDepartments || availableDepartments.length === 0}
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
