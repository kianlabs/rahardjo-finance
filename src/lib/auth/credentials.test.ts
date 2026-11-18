import { describe, expect, it } from 'vitest'

import {
  STAFF_EMAIL_DOMAIN,
  credentialsSchema,
  pinSchema,
  toStaffEmail,
  usernameSchema,
} from './credentials'

describe('credentials validation and formatting', () => {
  describe('usernameSchema', () => {
    it('menerima username valid dengan huruf, angka, titik, strip, dan garis bawah', () => {
      const validCases = ['barista.1', 'admin_staff', 'user-01', 'abc', 'a'.repeat(32)]
      for (const username of validCases) {
        const result = usernameSchema.safeParse(username)
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data).toBe(username)
        }
      }
    })

    it('melakukan normalisasi spasi (trim) dan huruf besar (lowercase)', () => {
      const result = usernameSchema.safeParse('  Barista.Rahardjo_01  ')
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toBe('barista.rahardjo_01')
      }
    })

    it('menolak username kurang dari 3 karakter setelah dinormalisasi', () => {
      const shortCases = ['', '  ', 'a', 'ab', '  ab  ']
      for (const username of shortCases) {
        const result = usernameSchema.safeParse(username)
        expect(result.success).toBe(false)
      }
    })

    it('menolak username lebih dari 32 karakter', () => {
      const longUsername = 'a'.repeat(33)
      const result = usernameSchema.safeParse(longUsername)
      expect(result.success).toBe(false)
    })

    it('menolak karakter yang tidak diperbolehkan seperti spasi atau simbol', () => {
      const invalidChars = ['user name', 'admin@staff', 'staff#01', 'user!name', 'admin$']
      for (const username of invalidChars) {
        const result = usernameSchema.safeParse(username)
        expect(result.success).toBe(false)
      }
    })
  })

  describe('pinSchema', () => {
    it('menerima PIN valid tepat 6 digit', () => {
      const validPins = ['123456', '000000', '987654', '010203']
      for (const pin of validPins) {
        const result = pinSchema.safeParse(pin)
        expect(result.success).toBe(true)
        if (result.success) {
          expect(result.data).toBe(pin)
        }
      }
    })

    it('menolak PIN dengan 5 digit', () => {
      const result = pinSchema.safeParse('12345')
      expect(result.success).toBe(false)
    })

    it('menolak PIN dengan 7 digit', () => {
      const result = pinSchema.safeParse('1234567')
      expect(result.success).toBe(false)
    })

    it('menolak PIN yang mengandung huruf atau simbol atau spasi', () => {
      const invalidPins = ['12345a', 'abcdef', '12 456', '12-345', '12.345', ' 123456 ']
      for (const pin of invalidPins) {
        const result = pinSchema.safeParse(pin)
        expect(result.success).toBe(false)
      }
    })
  })

  describe('credentialsSchema', () => {
    it('memvalidasi pasangan username dan PIN yang benar', () => {
      const result = credentialsSchema.safeParse({
        username: '  Admin_01  ',
        pin: '654321',
      })
      expect(result.success).toBe(true)
      if (result.success) {
        expect(result.data).toEqual({
          username: 'admin_01',
          pin: '654321',
        })
      }
    })
  })

  describe('toStaffEmail', () => {
    it('memetakan username ke email sintetis staff dengan domain yang tepat', () => {
      expect(STAFF_EMAIL_DOMAIN).toBe('staff.rahardjo.app')
      expect(toStaffEmail('barista01')).toBe('barista01@staff.rahardjo.app')
    })

    it('menormalkan spasi dan huruf kapital sebelum digabung dengan domain', () => {
      expect(toStaffEmail('  BARISTA.Kopi  ')).toBe('barista.kopi@staff.rahardjo.app')
    })
  })
})
