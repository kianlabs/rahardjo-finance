import type { AccountRole } from '@/lib/auth/accounts'

export const ROLE_LABELS: Record<AccountRole, string> = {
  ADMIN: 'Finance / Owner',
  BARISTA: 'Barista',
}

const LAST_SIGN_IN_FORMAT = new Intl.DateTimeFormat('id-ID', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Jakarta',
})

export function formatLastSignIn(value: string | null): string {
  if (!value) return 'Belum pernah'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Belum pernah'
  return `${LAST_SIGN_IN_FORMAT.format(date)} WIB`
}
