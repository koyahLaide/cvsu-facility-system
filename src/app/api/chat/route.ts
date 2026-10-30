import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { rateLimit, clientKey } from '@/lib/rate-limit'

const chatSchema = z.object({
  message: z.string(),
  sessionId: z.string().optional()
})

// Embedded FAQ keyword map: which stored question a free-form question maps to.
// Rule-based only — the chatbot never calls an external AI service.
const FAQ_KEYWORDS: Record<string, string[]> = {
  'how do i submit a report?': ['submit', 'file a report', 'report an issue', 'new report', 'how to report'],
  'how do i track my report?': ['track', 'status', 'progress', 'check my report', 'update on my'],
  'what categories are available?': ['categor', 'carpentry', 'masonry', 'plumbing', 'electrical', 'auxiliary', 'type of issue']
}

// Pre-defined responses for quick actions
const QUICK_RESPONSES: Record<string, string> = {
  "how do i submit a report?": `To submit a report, follow these steps:

1. **Log in** to your CvSU Facility Services account
2. Click the **"Submit Report"** button on your dashboard
3. Fill in the required information:
   • Choose the **college** and **location** where the issue is
   • Provide a detailed **description** of the issue
   • Set the **priority level** (Low, Medium, High, Urgent)
4. Click **"Submit"** to send your report

You'll receive a unique ticket number (e.g., CvSU-2026-01-0001) to track your report's progress.

**Note:** You do not need to select a category — the GSO (General Services Office) will assign the appropriate category after receiving your report.`,

  "how do i track my report?": `You can track your report's progress in several ways:

**Through Your Dashboard:**
1. Log in to your account
2. Go to **"My Reports"** section
3. View all your submitted reports and their current status

**Using Ticket Number:**
Each report has a unique ticket number (e.g., CvSU-2026-01-0001). Keep this number for reference.

**Status Updates:**
Your report goes through these stages:
• **Submitted** - Report received
• **Under Review** - College staff reviewing
• **Forwarded to GSO** - Sent to General Services Office
• **Acknowledged** - GSO has received and validated
• **In Progress** - Work has begun
• **Resolved** - Issue has been fixed
• **Rejected** - Request was not approved
• **Closed** - Request completed

You'll receive notifications when the status changes!`,

  "what categories are available?": `The GSO (General Services Office) uses the following categories for facility reports:

**🔨 Carpentry**
- Woodwork, doors, windows, furniture repair, damaged wooden fixtures

**🧱 Masonry**
- Concrete, walls, tiles, flooring, structural surface repairs

**🚿 Plumbing**
- Leaks, clogged pipes, drainage issues, water supply problems

**⚡ Electrical**
- Wiring, outlets, lighting, power outages, electrical fixtures

**🔧 Auxiliary**
- General support, equipment, miscellaneous facility issues

**Important:** As a student or faculty member, you do **not** choose the category when submitting a report. The GSO will review your report and assign the appropriate category. Just describe the issue clearly and the GSO will handle the classification!`
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const body = await request.json()
    const { message } = chatSchema.parse(body)

    // Check for predefined responses first (case-insensitive)
    const normalizedMessage = message.toLowerCase().trim()
    if (QUICK_RESPONSES[normalizedMessage]) {
      return NextResponse.json({
        message: QUICK_RESPONSES[normalizedMessage],
        isBot: true
      })
    }

    // Rate-limit free-form questions: the canned answers above are returned
    // instantly, so this only caps how often the keyword matcher and fallback
    // run. 20 messages / 5 min is far beyond human typing.
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? request.headers.get('x-real-ip')
    if (!rateLimit(clientKey(ip, `chat:${session.user.id}`), 20, 5 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'You are sending messages too quickly. Please wait a moment.' },
        { status: 429 }
      )
    }

    // Embedded rule-based FAQ matching (exact wording is handled above)
    const match = Object.keys(QUICK_RESPONSES).find((key) =>
      FAQ_KEYWORDS[key]?.some((word) => normalizedMessage.includes(word))
    )

    if (match) {
      return NextResponse.json({
        message: QUICK_RESPONSES[match],
        isBot: true
      })
    }

    // No stored answer matches: show the questions this assistant can answer
    const faqList = Object.keys(QUICK_RESPONSES)
      .map((key) => `• ${key.charAt(0).toUpperCase() + key.slice(1).replace(/\bi\b/g, 'I')}`)
      .join('\n')

    return NextResponse.json({
      message: `I can only answer the following frequently asked questions:\n\n${faqList}\n\nPlease pick one of these, or contact the GSO office directly for other concerns.`,
      isBot: true
    })
  } catch (error) {
    console.error('Chat error:', error)
    return NextResponse.json(
      { 
        error: 'Failed to process chat message',
        message: "I apologize, I'm having trouble connecting right now. Please try again in a moment.",
        isBot: true
      },
      { status: 500 }
    )
  }
}
