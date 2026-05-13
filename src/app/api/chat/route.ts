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
5. Help users understand the workflow

Key information about the system:
- Students and faculty can submit maintenance/facility reports
- Reports can be submitted anonymously for privacy
- Each report gets a unique ticket number (format: CvSU-YYYY-MM-XXXX)
- When submitting, students do NOT choose a category — the GSO (General Services Office) assigns the category after receiving the report
- Reports are first reviewed by department faculty, who can forward them to GSO
- GSO staff assigns the category, then handles the actual maintenance/repair work
- Users can track their report status and receive notifications through the system
- When a report is resolved, students can leave a star rating and feedback for GSO service

Report categories (assigned by GSO, not the student):
- Carpentry: woodwork, doors, windows, furniture repair
- Masonry: concrete, walls, tiles, flooring
- Plumbing: leaks, pipes, drainage, water supply
- Electrical: wiring, outlets, lighting, power issues
- Auxiliary: general support, equipment, miscellaneous facility issues

Priority levels: Low, Medium, High, Urgent

Status flow: Submitted → Under Review → Forwarded to GSO → Acknowledged → In Progress → Resolved → Closed

Admin can create and manage GSO personnel accounts through the Admin dashboard.

Be friendly, helpful, and concise. If users ask about specific reports, remind them they can check their dashboard for status updates.

Respond in English but you can understand Filipino/Tagalog if the user speaks in that language.`

// Pre-defined responses for quick actions
const QUICK_RESPONSES: Record<string, string> = {
  "how do i submit a report?": `To submit a report, follow these steps:

1. **Log in** to your CvSU Facility Services account
2. Click the **"Submit Report"** button on your dashboard
3. Fill in the required information:
   • Choose the **department** and **location** where the issue is
   • Provide a detailed **description** of the issue
   • Set the **priority level** (Low, Medium, High, Urgent)
4. Choose whether to submit **anonymously** or with your identity
5. Click **"Submit"** to send your report

You'll receive a unique ticket number (e.g., CvSU-2024-01-0001) to track your report's progress.

**Note:** You do not need to select a category — the GSO (General Services Office) will assign the appropriate category after receiving your report.`,

  "can i report anonymously?": `Yes! You can submit reports anonymously for privacy.

When filling out the report form, you'll see an **"Submit Anonymously"** option. Check this box to hide your identity from the review process.

**Important notes:**
• Your report will still be processed the same way
• GSO staff will still address the issue
• You won't be identified in any communications
• You can still track your report using the ticket number

This feature ensures students and staff can report issues without fear of repercussions.`,

  "how do i track my report?": `You can track your report's progress in several ways:

**Through Your Dashboard:**
1. Log in to your account
2. Go to **"My Reports"** section
3. View all your submitted reports and their current status

**Using Ticket Number:**
Each report has a unique ticket number (e.g., CvSU-2024-01-0001). Keep this number for reference.

**Status Updates:**
Your report goes through these stages:
• **Submitted** - Report received
• **Under Review** - Department faculty reviewing
• **Forwarded to GSO** - Sent to General Services Office
• **Acknowledged** - GSO has received and validated
• **In Progress** - Work has begun
• **Resolved** - Issue has been fixed

You'll receive notifications when the status changes!`,

  "what categories are available?": `The GSO (General Services Office) uses the following categories for facility reports:

**🪵 Carpentry**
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

    // Use ZAI SDK for other queries
    const zai = await ZAI.create()

    const response = await zai.chat.completions.create({
      messages: [
        { role: 'assistant', content: SYSTEM_PROMPT },
        { role: 'user', content: message }
      ],
      thinking: { type: 'disabled' }
    })

    const aiResponse = response.choices[0]?.message?.content

    if (!aiResponse) {
      return NextResponse.json({
        message: "I apologize, I couldn't process your request. Please try again or contact support if the issue persists.",
        isBot: true
      })
    }

    return NextResponse.json({
      message: aiResponse,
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
