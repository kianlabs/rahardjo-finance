import type { UserRole } from '../auth/access'
import type { ShiftReportRow } from './types'

type ShiftReportAccessTarget = Pick<ShiftReportRow, 'status' | 'incharge_id'>

export function canManageShiftRevenue(role?: UserRole | null): boolean {
  return role === 'ADMIN'
}

export function canEditShiftDraft(params: {
  userId: string
  report: ShiftReportAccessTarget | null
}): boolean {
  const { userId, report } = params
  if (!report || !userId) return false
  return report.status === 'DRAFT' && report.incharge_id === userId
}

export function canDeleteShiftReport(params: {
  role?: UserRole | null
  userId: string
  report: ShiftReportAccessTarget | null
}): boolean {
  const { role, userId, report } = params
  if (!report || !role) return false
  if (report.status !== 'DRAFT' && report.status !== 'SUBMITTED') return false
  if (role === 'ADMIN') return true
  return Boolean(userId && report.incharge_id === userId)
}
