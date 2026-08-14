import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import bcrypt from 'bcryptjs'
import { z } from 'zod'

const registerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string()
    .email('Invalid email address')
    .refine((val) => val.toLowerCase().endsWith('@cvsu.edu.ph'), {
      message: 'Only @cvsu.edu.ph email addresses are accepted'
    }),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  role: z.enum(['STUDENT', 'SCHOOL_EMPLOYEE', 'PROFESSOR', 'GSO']),
  studentId: z.string().optional(),
  employeeId: z.string().optional(),
  phone: z.string().optional(),
  departmentId: z.string().optional()
})

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    
    // Validate input
    const validatedData = registerSchema.parse(body)
    
    // Check if user already exists
    const existingUser = await prisma.user.findUnique({
      where: { email: validatedData.email }
    })
    
    if (existingUser) {
      return NextResponse.json(
        { error: 'An account with this email already exists' },
        { status: 400 }
      )
    }
    
    // Validate role-specific fields
    if (validatedData.role === 'STUDENT' && !validatedData.studentId) {
      return NextResponse.json(
        { error: 'Student ID is required for students' },
        { status: 400 }
      )
    }
    
    if ((validatedData.role === 'SCHOOL_EMPLOYEE' || validatedData.role === 'PROFESSOR') && !validatedData.employeeId) {
      return NextResponse.json(
        { error: 'Employee ID is required for school employees and professors' },
        { status: 400 }
      )
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(validatedData.password, 10)
    
    // Create user
    const user = await prisma.user.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        password: hashedPassword,
        role: validatedData.role,
        studentId: validatedData.studentId || null,
        employeeId: validatedData.employeeId || null,
        phone: validatedData.phone || null,
        departmentId: validatedData.departmentId || null
      }
    })
    
    return NextResponse.json({
      message: 'Account created successfully',
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role
      }
    })
    
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: error.errors[0].message },
        { status: 400 }
      )
    }
    
    console.error('Registration error:', error)
    return NextResponse.json(
      { error: 'Failed to create account. Please try again.' },
      { status: 500 }
    )
  }
}
