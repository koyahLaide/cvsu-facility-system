import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import ZAI from 'z-ai-web-dev-sdk'

const chatSchema = z.object({
  message: z.string(),
  sessionId: z.string().optional()
})

// System prompt for the chatbot
const SYSTEM_PROMPT = `You are a helpful assistant for the CvSU (Cavite State University) Facility Services and Maintenance Request System. 

Your role is to:
1. Help students, faculty, and staff report facility maintenance issues
2. Guide users through the reporting process
3. Answer questions about the system and how it works
4. Provide information about report statuses and procedures
5. Help users understand the workflow: Student → Department Faculty → GSO (General Services Office)

Key information about the system:
- Students can submit maintenance/facility reports
- Reports can be submitted anonymously for privacy
- Each report gets a unique ticket number (format: CvSU-YYYY-MM-XXXX)
- Reports are first reviewed by department faculty
- Faculty forwards reports to GSO for action
- GSO staff handles the actual maintenance/repair work
- Users can track their report status through the system

Report categories include: Electrical, Plumbing, Structural, Cleaning, Landscaping, HVAC, Safety, Obstruction, Furniture, Equipment, and Other.

Priority levels: Low, Medium, High, Urgent

Status flow: Submitted → Under Review → Forwarded to GSO → Acknowledged → In Progress → Resolved/Closed

Be friendly, helpful, and concise. If users ask about specific reports, remind them they can check their dashboard for status updates.

Respond in English but you can understand Filipino/Tagalog if the user speaks in that language.`

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { message } = chatSchema.parse(body)

    // Use ZAI from z-ai-web-dev-sdk
    const zai = await ZAI.create()

    const response = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: SYSTEM_PROMPT },
        { role: 'user', content: message }
      ],
      thinking: { type: 'disabled' }
    })

    return NextResponse.json({
      message: response.choices[0]?.message?.content || 'I apologize, I could not process your request. Please try again.',
      isBot: true
    })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process chat message',
        message: 'I apologize, I encountered an error. Please try again later.',
        isBot: true
      },
      { status: 500 }
    )
  }
}
