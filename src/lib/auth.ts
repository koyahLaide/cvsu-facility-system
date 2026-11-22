import type { NextAuthOptions, Session } from 'next-auth'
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
    /** Epoch ms of the last request that used this session — the server-side idle clock. */
    lastActivity?: number
    /** Set when the account was demoted, deactivated or removed mid-session. */
    revoked?: boolean
  }
}

// Server-side idle ceiling. The client enforces the idle policy only while its
// tab is alive (10 min idle -> 30 s warning -> sign out, see
// src/components/auth/idle-timeout-handler.tsx), so a closed browser never
// runs that clock. The JWT therefore records when it was last used, and a
// request arriving after this ceiling finds the session dead: /api/auth/session
// returns an empty payload (the app flips to the login screen) and
// getServerSession() returns null (every API route answers 401).
//
// 10 min idle + 30 s client warning + 30 s slack for the 30 s notification
// poll that keeps a live, focused tab stamped. Closed or backgrounded for
// longer than this and the next visit requires signing in again.
const SERVER_IDLE_TIMEOUT_MS = 10 * 60 * 1000 + 30 * 1000 + 30 * 1000 // 11 minutes

function isIdleExpired(lastActivity: number | undefined | null): boolean {
  // A token with no timestamp predates idle tracking (or was issued by an
  // older build) — treat it as expired so it cannot outlive the policy.
  if (typeof lastActivity !== 'number') return true
  return Date.now() - lastActivity > SERVER_IDLE_TIMEOUT_MS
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
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id
        token.role = (user as unknown as { role: string }).role
        token.departmentId = (user as unknown as { departmentId?: string | null }).departmentId
        token.lastActivity = Date.now()
        return token
      }

      if (trigger === 'update') {
        token.lastActivity = Date.now()
        return token
      }

      if (!isIdleExpired(token.lastActivity)) {
        // This request counts as use of the session — refresh the idle clock.
        token.lastActivity = Date.now()
      }
      // Roles are stamped into the token at sign-in, so a demoted admin would
      // otherwise keep admin API access until that token was replaced. GSO
      // tokens re-read the account on every request (one indexed lookup; only
      // these two roles change in-app) and adopt the stored role, so a
      // promotion or demotion applies on the account's next request instead of
      // its next sign-in. A deactivated or deleted account is revoked outright.
      if (token.role === 'ADMIN' || token.role === 'GSO_STAFF') {
        const account = await prisma.user.findUnique({
          where: { id: token.id },
          select: { role: true, isActive: true, departmentId: true }
        })
        if (!account || !account.isActive) {
          token.revoked = true
          return token
        }
        token.role = account.role
        token.departmentId = account.departmentId
      }

      // Past the ceiling (or missing a timestamp): leave lastActivity stale so
      // the session stays expired until a fresh sign-in reissues the token.
      return token
    },
    async session({ session, token }) {
      if (!token.id || token.revoked || isIdleExpired(token.lastActivity)) {
        // An empty payload is NextAuth's "no session": the client reads it as
        // unauthenticated and getServerSession() resolves to null.
        return {} as unknown as Session
      }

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
