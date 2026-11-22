import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { getServerSession } from 'next-auth'
import { authOptions } from '@/lib/auth'
import { isAdmin } from '@/lib/permissions'
import { logAudit } from '@/lib/audit'
import bcrypt from 'bcryptjs'
import { z } from 'zod'
import { UserRole } from '@prisma/client'

const createUserSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(['GSO_STAFF', 'ADMIN'])
})

const changeRoleSchema = z.object({
  role: z.enum(['GSO_STAFF', 'ADMIN'])
})

export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const role = searchParams.get('role')
    const validRole = role && Object.values(UserRole).includes(role as UserRole) ? (role as UserRole) : undefined

    const users = await prisma.user.findMany({
      where: validRole ? { role: validRole } : undefined,
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        isActive: true,
        createdAt: true,
        studentId: true,
        employeeId: true,
        department: { select: { name: true } }
      },
      orderBy: { createdAt: 'desc' }
    })
    return NextResponse.json(users)
  } catch (error) {
    console.error('Error fetching users:', error)
    return NextResponse.json({ error: 'Failed to fetch users' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const body = await request.json()
    const { name, email, password, role } = createUserSchema.parse(body)

    const existing = await prisma.user.findUnique({ where: { email } })
    if (existing) return NextResponse.json({ error: 'Email already in use' }, { status: 400 })

    const hashedPassword = await bcrypt.hash(password, 12)
    const user = await prisma.user.create({
      data: { name, email, password: hashedPassword, role },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }
    })

    await logAudit({
      userId: session.user.id,
      action: 'USER_CREATED',
      details: `Created ${role} account for ${name} (${email})`
    })

    return NextResponse.json(user, { status: 201 })
  } catch (error) {
    console.error('Error creating user:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to create user' }, { status: 500 })
  }
}

// Two operations share this endpoint: a JSON body changes the account's role
// (GSO personnel <-> GSO admin), while an empty body keeps the original
// "reactivate this account" behaviour.
export async function PATCH(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')
    if (!userId) return NextResponse.json({ error: 'User ID required' }, { status: 400 })

    const rawBody = await request.text()
    if (rawBody.trim().length === 0) {
      const user = await prisma.user.update({ where: { id: userId }, data: { isActive: true } })

      await logAudit({
        userId: session.user.id,
        action: 'USER_REACTIVATED',
        details: `Reactivated ${user.role} account for ${user.name} (${user.email})`
      })

      return NextResponse.json({ success: true })
    }

    let parsed: unknown
    try {
      parsed = JSON.parse(rawBody)
    } catch {
      return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 })
    }
    const { role } = changeRoleSchema.parse(parsed)

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, role: true }
    })
    if (!target) return NextResponse.json({ error: 'User not found' }, { status: 404 })
    if (target.role === role) return NextResponse.json({ success: true, role })

    // An admin cannot demote themselves: with a single admin account that would
    // leave nobody able to manage users again.
    if (userId === session.user.id) {
      return NextResponse.json({ error: 'You cannot change your own role' }, { status: 400 })
    }
    // Only the two GSO roles take part in promotion/demotion.
    if (target.role !== 'GSO_STAFF' && target.role !== 'ADMIN') {
      return NextResponse.json(
        { error: 'Only GSO personnel and GSO admin accounts can be promoted or demoted' },
        { status: 400 }
      )
    }
    if (target.role === 'ADMIN' && role === 'GSO_STAFF') {
      const otherAdmins = await prisma.user.count({
        where: { role: 'ADMIN', isActive: true, id: { not: userId } }
      })
      if (otherAdmins === 0) {
        return NextResponse.json({ error: 'At least one active GSO admin must remain' }, { status: 400 })
      }
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: { id: true, name: true, email: true, role: true, isActive: true, createdAt: true }
    })

    await logAudit({
      userId: session.user.id,
      action: 'USER_ROLE_CHANGED',
      details: `Changed ${target.role} to ${role} for ${target.name} (${target.email})`
    })

    return NextResponse.json(updated)
  } catch (error) {
    console.error('Error updating user:', error)
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.issues[0].message }, { status: 400 })
    }
    return NextResponse.json({ error: 'Failed to update user' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions)
    if (!session?.user || !isAdmin(session.user.role)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
    const { searchParams } = new URL(request.url)
    const userId = searchParams.get('id')
    if (!userId) return NextResponse.json({ error: 'User ID required' }, { status: 400 })
    if (userId === session.user.id) {
      return NextResponse.json({ error: 'Cannot deactivate your own account' }, { status: 400 })
    }
    const user = await prisma.user.update({ where: { id: userId }, data: { isActive: false } })

    await logAudit({
      userId: session.user.id,
      action: 'USER_DEACTIVATED',
      details: `Deactivated ${user.role} account for ${user.name} (${user.email})`
    })

    return NextResponse.json({ success: true })
  } catch (error) {
    console.error('Error deactivating user:', error)
    return NextResponse.json({ error: 'Failed to deactivate user' }, { status: 500 })
  }
}
