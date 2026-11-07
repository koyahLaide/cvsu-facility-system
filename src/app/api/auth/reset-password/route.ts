import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { createHash } from 'crypto'
import { rateLimit, clientKey } from '@/lib/rate-limit'

const resetSchema = z.object({
  token: z.string().min(32, 'This reset link is invalid.'),
  password: z.string().min(6, 'Password must be at least 6 characters')
})

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? request.headers.get('x-real-ip')
    if (!rateLimit(clientKey(ip, 'reset-password'), 10, 15 * 60 * 1000)) {
      return NextResponse.json(
        { error: 'Too many attempts. Please request a new reset link later.' },
        { status: 429 }
      )
    }

    const { token, password } = resetSchema.parse(await request.json())

    const record = await prisma.passwordResetToken.findUnique({
      where: { tokenHash: hashToken(token) },
      include: { user: true }
    })

    if (!record || record.usedAt || record.expiresAt.getTime() < Date.now()) {
      return NextResponse.json(
        { error: 'This reset link is invalid or has expired. Please request a new one.' },
        { status: 400 }
      )
    }

    if (!record.user.isActive) {
      return NextResponse.json(
        { error: 'This account is inactive. Please contact the General Services Office.' },
        { status: 400 }
      )
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    await prisma.$transaction([
      prisma.user.update({
        where: { id: record.userId },
        data: { password: hashedPassword }
      }),
      prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() }
      }),
      // Any other outstanding link for this user stops working.
      prisma.passwordResetToken.deleteMany({
        where: { userId: record.userId, usedAt: null }
      })
    ])

    return NextResponse.json({ message: 'Password updated. You can now sign in.' })
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    console.error('[reset-password] Unexpected error:', error)
    return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
  }
}
