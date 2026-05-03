'use client'

import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Star } from 'lucide-react'

interface FeedbackFormProps {
  reportId: string
  ticketNumber: string
  onFeedbackSubmitted?: () => void
}

export function FeedbackForm({ reportId, ticketNumber, onFeedbackSubmitted }: FeedbackFormProps) {
  const [rating, setRating] = useState(0)
  const [responseTime, setResponseTime] = useState(0)
  const [serviceQuality, setServiceQuality] = useState(0)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)

  const submitFeedbackMutation = useMutation({
    mutationFn: async (data: {
      rating: number
      responseTime: number
      serviceQuality: number
      comment: string
    }) => {
      const response = await fetch(`/api/reports/${reportId}/feedback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
      if (!response.ok) {
        throw new Error('Failed to submit feedback')
      }
      return response.json()
    },
    onSuccess: () => {
      setSubmitted(true)
      onFeedbackSubmitted?.()
    }
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (rating === 0 || responseTime === 0 || serviceQuality === 0) {
      return
    }
    submitFeedbackMutation.mutate({ rating, responseTime, serviceQuality, comment })
  }

  if (submitted) {
    return (
      <div className="text-center py-4">
        <div className="flex justify-center mb-2">
          <Star className="w-8 h-8 fill-yellow-400 text-yellow-400" />
        </div>
        <p className="text-green-600 font-medium">Thank you for your feedback!</p>
        <p className="text-sm text-muted-foreground">Your response has been recorded.</p>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {/* Overall Rating */}
      <div>
        <p className="text-sm font-medium mb-2">Overall Rating *</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setRating(star)}
              className="focus:outline-none"
            >
              <Star
                className={`w-8 h-8 transition-colors ${
                  star <= rating
                    ? 'fill-yellow-400 text-yellow-400'
                    : 'text-gray-300 hover:text-yellow-300'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Response Time */}
      <div>
        <p className="text-sm font-medium mb-2">Response Time *</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setResponseTime(star)}
              className="focus:outline-none"
            >
              <Star
                className={`w-8 h-8 transition-colors ${
                  star <= responseTime
                    ? 'fill-yellow-400 text-yellow-400'
                    : 'text-gray-300 hover:text-yellow-300'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Service Quality */}
      <div>
        <p className="text-sm font-medium mb-2">Service Quality *</p>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((star) => (
            <button
              key={star}
              type="button"
              onClick={() => setServiceQuality(star)}
              className="focus:outline-none"
            >
              <Star
                className={`w-8 h-8 transition-colors ${
                  star <= serviceQuality
                    ? 'fill-yellow-400 text-yellow-400'
                    : 'text-gray-300 hover:text-yellow-300'
                }`}
              />
            </button>
          ))}
        </div>
      </div>

      {/* Comment */}
      <div>
        <p className="text-sm font-medium mb-2">Additional Comments (Optional)</p>
        <Textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Share your experience with the GSO service..."
          className="min-h-20"
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={rating === 0 || responseTime === 0 || serviceQuality === 0 || submitFeedbackMutation.isPending}
      >
        {submitFeedbackMutation.isPending ? 'Submitting...' : 'Submit Feedback'}
      </Button>
    </form>
  )
}