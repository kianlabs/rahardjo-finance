import { z } from 'zod'

export const STAFF_EMAIL_DOMAIN = 'staff.rahardjo.app'

export const usernameSchema = z
  .string()
  .transform((val) => val.trim().toLowerCase())
  .pipe(
    z
      .string()
      .min(3, 'Username minimal 3 karakter')
      .max(32, 'Username maksimal 32 karakter')
      .regex(
        /^[a-z0-9._-]+$/,
        'Username hanya boleh berisi huruf kecil, angka, titik, garis bawah, dan strip'
      )
  )

export const pinSchema = z
  .string()
  .regex(/^\d{6}$/, 'PIN harus 6 digit angka')

export const credentialsSchema = z.object({
  username: usernameSchema,
  pin: pinSchema,
})

export type Credentials = z.infer<typeof credentialsSchema>

export function toStaffEmail(username: string): string {
  const normalized = username.trim().toLowerCase()
  return `${normalized}@${STAFF_EMAIL_DOMAIN}`
}
