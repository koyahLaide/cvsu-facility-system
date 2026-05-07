import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from './db'
import bcrypt from 'bcryptjs'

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
        console.log('[Auth] Authorizing user:', credentials?.email)
        
        if (!credentials?.email || !credentials?.password) {
          console.log('[Auth] Missing credentials')
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: { department: true }
        })

        console.log('[Auth] User found:', user ? { id: user.id, email: user.email, role: user.role, isActive: user.isActive } : 'Not found')

        if (!user || !user.isActive) {
          console.log('[Auth] User not found or inactive')
          return null
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user.password
        )

        console.log('[Auth] Password match:', passwordMatch)

        if (!passwordMatch) {
          return null
        }

        console.log('[Auth] Authorization successful for:', user.email)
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
    async jwt({ token, user }) {
      console.log('[Auth JWT] Callback - user:', user ? 'present' : 'not present')
      if (user) {
        token.id = user.id
        token.role = (user as unknown as { role: string }).role
        token.departmentId = (user as unknown as { departmentId?: string | null }).departmentId
      }
      return token
    },
    async session({ session, token }) {
      console.log('[Auth Session] Callback - token:', token ? 'present' : 'not present')
      if (session.user) {
        session.user.id = token.id
        session.user.role = token.role
        session.user.departmentId = token.departmentId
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
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: false, // Set to true in production with HTTPS
        // Ensure cookie works in various environments
        domain: undefined // Let browser determine domain
      }
    },
    callbackUrl: {
      name: `next-auth.callback-url`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: false
      }
    },
    csrfToken: {
      name: `next-auth.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: false
      }
    }
  },
  debug: true
}
