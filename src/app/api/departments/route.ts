import { NextResponse } from 'next/server'
import { prisma } from '@/lib/db'

export async function GET() {
  try {
    console.log('[Departments API] Fetching departments...')
    
    const departments = await prisma.department.findMany({
      orderBy: { name: 'asc' }
    })
    
    console.log('[Departments API] Found departments:', departments.length)
    
    return NextResponse.json(departments)
  } catch (error) {
    console.error('[Departments API] Error fetching departments:', error)
    
    // Return more detailed error info for debugging
    return NextResponse.json(
      { 
        error: 'Failed to fetch departments',
        details: error instanceof Error ? error.message : 'Unknown error'
      },
      { status: 500 }
    )
  }
}