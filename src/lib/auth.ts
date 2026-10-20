import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from './db'
import bcrypt from 'bcryptjs'

const isProduction = process.env.NODE_ENV === 'production'

// Session-cookie flags: cookies must be Secure in production (HTTPS) so they
// are never sent over plaintext HTTP; localhost dev has no HTTPS, so plain
// cookies are required there.
const cookieSecure = isProduction

// NextAuth needs a secret to sign JWTs. A missing secret in production used to
// fall back to a string committed to the repo — anyone with the source could
// forge admin sessions. Fail fast in production instead.
function resolveSecret(): string {
  const secret = process.env.NEXTAUTH_SECRET
  if (secret) return secret
  if (isProduction) {
    throw new Error(
      'NEXTAUTH_SECRET is not set. Refusing to start in production without it — ' +
        'generate one with `openssl rand -base64 32` and add it to the environment.'
    )
  }
  console.warn(
    '[auth] NEXTAUTH_SECRET is not set — using an insecure development-only fallback. ' +
      'Never deploy without setting NEXTAUTH_SECRET.'
  )
  return 'cvsu-facility-services-dev-only-secret'
}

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
        if (!credentials?.email || !credentials?.password) {
          return null
        }

        const user = await prisma.user.findUnique({
          where: { email: credentials.email },
          include: { department: true }
        })

        if (!user || !user.isActive) {
          return null
        }

        const passwordMatch = await bcrypt.compare(
          credentials.password,
          user.password
        )

        if (!passwordMatch) {
          return null
        }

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
      if (user) {
        token.id = user.id
        token.role = (user as unknown as { role: string }).role
        token.departmentId = (user as unknown as { departmentId?: string | null }).departmentId
      }
      return token
    },
    async session({ session, token }) {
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
  secret: resolveSecret(),
  cookies: {
    sessionToken: {
      name: `next-auth.session-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: cookieSecure,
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
        secure: cookieSecure
      }
    },
    csrfToken: {
      name: `next-auth.csrf-token`,
      options: {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        secure: cookieSecure
      }
    }
  },
  debug: process.env.NEXTAUTH_DEBUG === '1'
}
