import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from './db'
import bcrypt from 'bcryptjs'

// Extend the User type to include our custom fields
declare module 'next-auth' {
  interface Session {
    user: {
      id: string
      email: string
      name: string
      role: string
      departmentId?: string | null
    }
  }

  interface User {
    id: string
    email: string
    name: string
    role: string
    departmentId?: string | null
  }
}

declare module 'next-auth/jwt' {
  interface JWT {
    id: string
    role: string
    departmentId?: string | null
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'credentials',
      credentials: {
        email: { label: 'Email', type: 'email' },
        password: { label: 'Password', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) {
          console.log('Missing credentials')
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: { department: true }
        })

        console.log('Found user:', user ? user.email : 'not found')

        if (!user || !user.isActive) {
          console.log('User not found or inactive')
          return null
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user.password
        )

        console.log('Password match:', passwordMatch)

        if (!passwordMatch) {
          return null
        }

        // Return user object with all required fields
        return {
          id: user.id,
          email: user.email,
          name: user.name,
          role: user.role,
          departmentId: user.departmentId
        }
      }
    })
  ],
  callbacks: {
    async jwt({ token, user, trigger, session }) {
      // Initial sign in - user is available
      if (user) {
        console.log('JWT callback - user:', user.email, 'role:', user.role)
        token.id = user.id
        token.role = user.role
        token.departmentId = user.departmentId
      }
      
      // Handle session update
      if (trigger === 'update' && session) {
        token = { ...token, ...session }
      }
      
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        console.log('Session callback - setting user.id:', token.id)
        session.user.id = token.id as string
        session.user.role = token.role as string
        session.user.departmentId = token.departmentId as string | null
      }
      return session
    }
  },
  pages: {
    signIn: '/'
  },
  session: {
    strategy: 'jwt',
    maxAge: 30 * 24 * 60 * 60 // 30 days
  },
  secret: process.env.NEXTAUTH_SECRET || 'cvsu-facility-services-secret-key-2024',
  debug: true // Enable debug mode
}