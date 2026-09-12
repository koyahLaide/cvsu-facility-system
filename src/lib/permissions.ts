// Shared role-check helpers. Previously each API route re-implemented these
// as inline `session.user.role !== 'ADMIN' && ...` comparisons; consolidated
// here so the four roles (STUDENT, FACULTY, GSO_STAFF, ADMIN) and their
// permissions have one source of truth instead of drifting per route.
import type { UserRole } from '@prisma/client'

type RoleLike = UserRole | string | null | undefined

export function isAdmin(role: RoleLike): boolean {
  return role === 'ADMIN'
}

export function isGSOStaff(role: RoleLike): boolean {
  return role === 'GSO_STAFF'
}

export function isFaculty(role: RoleLike): boolean {
  return role === 'FACULTY'
}

export function isStudent(role: RoleLike): boolean {
  return role === 'STUDENT'
}

// GSO staff and admins share most operational permissions (acknowledging
// reports, assigning personnel, managing the personnel roster); admins
// additionally manage user accounts and departments.
export function isGSOOrAdmin(role: RoleLike): boolean {
  return role === 'GSO_STAFF' || role === 'ADMIN'
}
