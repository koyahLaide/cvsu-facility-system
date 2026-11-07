import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { z } from 'zod'
import { createHash, randomBytes } from 'crypto'
import { rateLimit, clientKey } from '@/lib/rate-limit'
import { sendPasswordResetEmail } from '@/lib/email'

const forgotSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address')
})

const TOKEN_TTL_MINUTES = 30

// Same wording whether or not the address is registered: telling a stranger
// "no such account" would let them enumerate who studies or works here.
const GENERIC_MESSAGE =
  'If an account exists for that email, a password reset link is on its way. Check your inbox and spam folder.'

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? request.headers.get('x-real-ip')
    if (!rateLimit(clientKey(ip, 'forgot-password'), 5, 15 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Too many reset requests. Please try again in a few minutes.' },
        { status: 429 }
      )
    }

    const { email } = forgotSchema.parse(await request.json())

    const user = await prisma.user.findUnique({ where: { email } })
    if (!user || !user.isActive) {
      // Same delay-ish path as the success case; nothing else to do.
      return NextResponse.json({ message: GENERIC_MESSAGE })
    }

    const token = randomBytes(32).toString('hex')
    const expiresAt = new Date(Date.now() + TOKEN_TTL_MINUTES * 60 * 1000)

    // Only the newest link should work: drop earlier unused tokens first.
    await prisma.$transaction([
      prisma.passwordResetToken.deleteMany({
        where: { userId: user.id, usedAt: null }
      }),
      prisma.passwordResetToken.create({
        data: { userId: user.id, tokenHash: hashToken(token), expiresAt }
      })
    ])

    // Prefer the origin the request actually came from when working on
    // localhost, so development links open the dev server instead of whatever
    // deployment NEXTAUTH_URL points at.
    const requestOrigin = request.nextUrl.origin
    const isLoopback = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(requestOrigin)
    const baseUrl = (isLoopback ? requestOrigin : process.env.NEXTAUTH_URL || requestOrigin).replace(
      /\/$/,
      ''
    )
    const resetUrl = `${baseUrl}/reset-password?token=${token}`

    const result = await sendPasswordResetEmail({
      to: user.email,
      name: user.name,
      resetUrl,
      expiresInMinutes: TOKEN_TTL_MINUTES
    })

    if (!result.sent) {
      // The account exists but mail could not go out. Log it, and keep the
      // response wording identical to the unknown-address case so the endpoint
      // still cannot be used to discover which emails are registered.
      console.error(`[forgot-password] Reset email for ${user.email} was not delivered (${result.error}).`)

      // While the mail provider is not configured, hand the link back to the
      // local/dev caller so the flow can still be demonstrated. Never in prod.
      if (result.error === 'email-not-configured' && process.env.NODE_ENV !== 'production') {
        return NextResponse.json({ message: GENERIC_MESSAGE, devResetUrl: resetUrl })
      }
    }

    return NextResponse.json({ message: GENERIC_MESSAGE })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('[forgot-password] Unexpected error:', error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
