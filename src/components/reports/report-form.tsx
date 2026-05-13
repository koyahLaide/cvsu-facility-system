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
import type { Priority } from '@prisma/client'
import { Loader2, Send, CheckCircle, FileText, Camera, X } from 'lucide-react'

const reportSchema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters'),
  description: z.string().min(10, 'Description must be at least 10 characters'),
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

async function uploadFile(file: File, type: 'document' | 'image'): Promise<string> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('type', type)
  const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error || 'Upload failed')
  return data.url as string
}

export function ReportForm({ onSuccess }: ReportFormProps) {
  const [success, setSuccess] = useState(false)
  const [ticketNumber, setTicketNumber] = useState<string | null>(null)
  const [isAnonymous, setIsAnonymous] = useState(false)

  // Document state
  const [docFile, setDocFile] = useState<File | null>(null)
  const [documentUrl, setDocumentUrl] = useState<string | null>(null)
  const [isUploadingDoc, setIsUploadingDoc] = useState(false)
  const [docError, setDocError] = useState<string | null>(null)

  // Image state
  const [imgFile, setImgFile] = useState<File | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [isUploadingImg, setIsUploadingImg] = useState(false)
  const [imgError, setImgError] = useState<string | null>(null)

  const queryClient = useQueryClient()

  const { data: departments = [] } = useQuery({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await fetch('/api/departments', { credentials: 'include' })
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
    defaultValues: { priority: 'MEDIUM' }
  })

  const createReportMutation = useMutation({
    mutationFn: async (data: ReportFormData) => {
      const sessionCheck = await fetch('/api/auth/session', { credentials: 'include' })
      const sessionData = await sessionCheck.json()
      if (!sessionData?.user) {
        throw new Error('You need to be logged in to submit a report. Please log in and try again.')
      }

      const response = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ ...data, documentUrl, imageUrl: imageUrl || undefined })
      })

      const result = await response.json()
      if (!response.ok) {
        if (response.status === 401) throw new Error('Your session has expired. Please log in again.')
        const errorParts: string[] = []
        if (result.error) errorParts.push(result.error)
        if (result.details) errorParts.push(result.details)
        throw new Error(errorParts.length > 0 ? errorParts.join(' - ') : `Server error (${response.status})`)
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
    }
  })

  const handleDocumentChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const name = file.name.toLowerCase()
    if (!name.endsWith('.pdf') && !name.endsWith('.docx')) {
      setDocError('Only PDF and DOCX files are allowed')
      setDocFile(null)
      setDocumentUrl(null)
      e.target.value = ''
      return
    }

    setDocFile(file)
    setDocError(null)
    setDocumentUrl(null)
    setIsUploadingDoc(true)

    try {
      const url = await uploadFile(file, 'document')
      setDocumentUrl(url)
    } catch (err) {
      setDocError(err instanceof Error ? err.message : 'Upload failed')
      setDocFile(null)
    } finally {
      setIsUploadingDoc(false)
    }
  }

  const handleImageChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    const name = file.name.toLowerCase()
    const validExts = ['.jpg', '.jpeg', '.png', '.webp']
    if (!validExts.some((ext) => name.endsWith(ext))) {
      setImgError('Only JPG, JPEG, PNG, and WEBP images are allowed')
      setImgFile(null)
      setImageUrl(null)
      e.target.value = ''
      return
    }

    setImgFile(file)
    setImgError(null)
    setImageUrl(null)
    setIsUploadingImg(true)

    try {
      const url = await uploadFile(file, 'image')
      setImageUrl(url)
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Upload failed')
      setImgFile(null)
    } finally {
      setIsUploadingImg(false)
    }
  }

  const clearDocument = () => {
    setDocFile(null)
    setDocumentUrl(null)
    setDocError(null)
  }

  const clearImage = () => {
    setImgFile(null)
    setImageUrl(null)
    setImgError(null)
  }

  const priorities = [
    { value: 'LOW', label: 'Low', color: 'text-gray-500' },
    { value: 'MEDIUM', label: 'Medium', color: 'text-yellow-500' },
    { value: 'HIGH', label: 'High', color: 'text-orange-500' },
    { value: 'URGENT', label: 'Urgent', color: 'text-red-500' }
  ]

  const onSubmit = (data: ReportFormData) => {
    if (!documentUrl) {
      setDocError('Supporting document is required. Please upload a PDF or DOCX file.')
      return
    }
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
              setDocFile(null)
              setDocumentUrl(null)
              setImgFile(null)
              setImageUrl(null)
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

          {/* Priority */}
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

          {/* Location Details */}
          <div className="space-y-4">
            <Label>Location Details</Label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="building" className="text-sm text-muted-foreground">Building</Label>
                <Input id="building" placeholder="e.g., CEIT Bldg" {...register('building')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="floor" className="text-sm text-muted-foreground">Floor</Label>
                <Input id="floor" placeholder="e.g., 2nd Floor" {...register('floor')} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="room" className="text-sm text-muted-foreground">Room</Label>
                <Input id="room" placeholder="e.g., Room 201" {...register('room')} />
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

          {/* Supporting Document (Required) */}
          <div className="space-y-2">
            <Label htmlFor="document">
              Supporting Document <span className="text-destructive">*</span>
            </Label>
            <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-4 space-y-3">
              {!docFile ? (
                <Input
                  id="document"
                  type="file"
                  accept=".pdf,.docx"
                  onChange={handleDocumentChange}
                  className="cursor-pointer"
                />
              ) : (
                <div className="flex items-center justify-between gap-2 p-2 bg-muted rounded">
                  <div className="flex items-center gap-2 text-sm min-w-0">
                    {isUploadingDoc ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin shrink-0 text-muted-foreground" />
                        <span className="truncate text-muted-foreground">Uploading {docFile.name}…</span>
                      </>
                    ) : documentUrl ? (
                      <>
                        <CheckCircle className="w-4 h-4 shrink-0 text-green-600" />
                        <span className="truncate text-green-700 font-medium">{docFile.name}</span>
                      </>
                    ) : null}
                  </div>
                  {!isUploadingDoc && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={clearDocument}
                      className="shrink-0 h-7 w-7 p-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  )}
                </div>
              )}
              {docError && (
                <p className="text-sm text-destructive flex items-center gap-1">{docError}</p>
              )}
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 shrink-0" />
                Please provide a letter signed by your adviser or department head.
                Accepted formats: PDF, DOCX · Max size: 10 MB
              </p>
            </div>
          </div>

          {/* Photo of Issue (Optional) */}
          <div className="space-y-2">
            <Label htmlFor="image">
              Photo of Issue <span className="text-muted-foreground text-sm font-normal">(Optional)</span>
            </Label>
            <div className="border-2 border-dashed border-muted-foreground/25 rounded-lg p-4 space-y-3">
              {!imgFile ? (
                <Input
                  id="image"
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp"
                  onChange={handleImageChange}
                  className="cursor-pointer"
                />
              ) : (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 p-2 bg-muted rounded">
                    <div className="flex items-center gap-2 text-sm min-w-0">
                      {isUploadingImg ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin shrink-0 text-muted-foreground" />
                          <span className="truncate text-muted-foreground">Uploading {imgFile.name}…</span>
                        </>
                      ) : imageUrl ? (
                        <>
                          <CheckCircle className="w-4 h-4 shrink-0 text-green-600" />
                          <span className="truncate text-green-700 font-medium">{imgFile.name}</span>
                        </>
                      ) : null}
                    </div>
                    {!isUploadingImg && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={clearImage}
                        className="shrink-0 h-7 w-7 p-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </Button>
                    )}
                  </div>
                  {imageUrl && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imageUrl}
                      alt="Preview"
                      className="w-full max-h-40 object-cover rounded-lg"
                    />
                  )}
                </div>
              )}
              {imgError && (
                <p className="text-sm text-destructive">{imgError}</p>
              )}
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 shrink-0" />
                Upload a photo of the issue for better context.
                Accepted formats: JPG, PNG, WEBP · Max size: 5 MB
              </p>
            </div>
          </div>

          <Button
            type="submit"
            className="w-full"
            disabled={createReportMutation.isPending || isUploadingDoc || isUploadingImg}
          >
            {createReportMutation.isPending ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Submitting…
              </>
            ) : isUploadingDoc || isUploadingImg ? (
              <>
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                Uploading files…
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
