'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Loader2, Star, CheckCircle } from 'lucide-react'

interface FeedbackFormProps {
  reportId: string
  onSuccess?: () => void
}

function StarRating({
  value,
  onChange,
  label,
}: {
  value: number
  onChange: (v: number) => void
  label: string
}) {
  return (
    <div className="space-y-1">
      <Label>{label}</Label>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button key={star} type="button" onClick={() => onChange(star)} className="p-1">
            <Star
              className={`w-6 h-6 transition-colors ${
                star <= value ? 'fill-yellow-400 text-yellow-400' : 'text-gray-300'
              }`}
            />
          </button>
        ))}
      </div>
    </div>
  )
}

export function FeedbackForm({ reportId, onSuccess }: FeedbackFormProps) {
  const [rating, setRating] = useState(0)
  const [responseTime, setResponseTime] = useState(0)
  const [serviceQuality, setServiceQuality] = useState(0)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const submitMutation = useMutation({
    mutationFn: async () => {
      const response = await fetch(`/api/reports/${reportId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          rating,
          responseTime,
          serviceQuality,
          ...(comment && { comment }),
        }),
      })
      const result = await response.json()
      if (!response.ok) throw new Error(result.error || 'Failed to submit feedback')
      return result
    },
    onSuccess: () => {
      setSubmitted(true)
      onSuccess?.()
    },
  })

  if (submitted) {
    return (
      <Card>
        <CardContent className="pt-6">
          <div className="text-center space-y-2">
            <CheckCircle className="w-10 h-10 text-green-600 mx-auto" />
            <p className="font-semibold">Thank you for your feedback!</p>
            <p className="text-sm text-muted-foreground">Your response helps us improve our service.</p>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Rate this Service</CardTitle>
        <CardDescription>Your feedback helps us improve our facility management service</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {submitMutation.error && (
          <Alert variant="destructive">
            <AlertDescription>
              {submitMutation.error instanceof Error
                ? submitMutation.error.message
                : 'Failed to submit feedback'}
            </AlertDescription>
          </Alert>
        )}

        <StarRating value={rating} onChange={setRating} label="Overall Rating *" />
        <StarRating value={responseTime} onChange={setResponseTime} label="Response Time *" />
        <StarRating value={serviceQuality} onChange={setServiceQuality} label="Service Quality *" />

        <div className="space-y-2">
          <Label htmlFor="comment">Additional Comments (Optional)</Label>
          <Textarea
            id="comment"
            placeholder="Share your experience..."
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            className="min-h-24"
          />
        </div>

        <Button
          className="w-full"
          onClick={() => submitMutation.mutate()}
          disabled={!rating || !responseTime || !serviceQuality || submitMutation.isPending}
        >
          {submitMutation.isPending ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Submitting...
            </>
          ) : (
            'Submit Feedback'
          )}
        </Button>
      </CardContent>
    </Card>
  )
}
