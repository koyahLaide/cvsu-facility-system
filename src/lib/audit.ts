import { prisma } from '@/lib/db'

interface LogAuditParams {
  userId: string
  action: string
  details?: string
  reportId?: string
}

// Best-effort audit trail write. Failures here must never break the
// business action that triggered them, so errors are swallowed and logged.
export async function logAudit({ userId, action, details, reportId }: LogAuditParams): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: { userId, action, details, reportId }
    })
  } catch (error) {
    console.error('[Audit] Failed to record audit log entry:', action, error)
  }
}
