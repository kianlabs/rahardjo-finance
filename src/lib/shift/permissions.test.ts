import { describe, expect, it } from 'vitest'
import { canDeleteShiftReport, canEditShiftDraft, canManageShiftRevenue } from './permissions'

describe('shift report permissions', () => {
  const ownerId = 'user-barista-1'
  const otherId = 'user-barista-2'
  const adminId = 'user-admin-1'

  describe('canManageShiftRevenue', () => {
    it('menyembunyikan input omzet dari BARISTA', () => {
      expect(canManageShiftRevenue('BARISTA')).toBe(false)
    })

    it('mengizinkan ADMIN mengelola omzet', () => {
      expect(canManageShiftRevenue('ADMIN')).toBe(true)
    })

    it('menolak role kosong', () => {
      expect(canManageShiftRevenue(undefined)).toBe(false)
      expect(canManageShiftRevenue(null)).toBe(false)
    })
  })

  describe('canEditShiftDraft', () => {
    it('mengizinkan pemilik mengedit draf miliknya', () => {
      expect(canEditShiftDraft({ userId: ownerId, report: { status: 'DRAFT', incharge_id: ownerId } })).toBe(true)
    })

    it('menolak edit draf milik barista lain atau laporan sudah dikirim', () => {
      expect(canEditShiftDraft({ userId: otherId, report: { status: 'DRAFT', incharge_id: ownerId } })).toBe(false)
      expect(canEditShiftDraft({ userId: ownerId, report: { status: 'SUBMITTED', incharge_id: ownerId } })).toBe(false)
      expect(canEditShiftDraft({ userId: ownerId, report: { status: 'LOCKED', incharge_id: ownerId } })).toBe(false)
    })
  })

  describe('canDeleteShiftReport', () => {
    it('mengizinkan pemilik draf menghapus draf miliknya', () => {
      expect(
        canDeleteShiftReport({
          role: 'BARISTA',
          userId: ownerId,
          report: { status: 'DRAFT', incharge_id: ownerId },
        })
      ).toBe(true)
    })

    it('mengizinkan pemilik laporan SUBMITTED menghapus laporannya untuk kirim ulang', () => {
      expect(
        canDeleteShiftReport({
          role: 'BARISTA',
          userId: ownerId,
          report: { status: 'SUBMITTED', incharge_id: ownerId },
        })
      ).toBe(true)
    })

    it('menolak barista menghapus draf atau laporan SUBMITTED milik barista lain', () => {
      expect(
        canDeleteShiftReport({
          role: 'BARISTA',
          userId: otherId,
          report: { status: 'DRAFT', incharge_id: ownerId },
        })
      ).toBe(false)
      expect(
        canDeleteShiftReport({
          role: 'BARISTA',
          userId: otherId,
          report: { status: 'SUBMITTED', incharge_id: ownerId },
        })
      ).toBe(false)
    })

    it('mengizinkan ADMIN menghapus draf dan laporan SUBMITTED milik siapa pun', () => {
      expect(
        canDeleteShiftReport({
          role: 'ADMIN',
          userId: adminId,
          report: { status: 'DRAFT', incharge_id: ownerId },
        })
      ).toBe(true)
      expect(
        canDeleteShiftReport({
          role: 'ADMIN',
          userId: adminId,
          report: { status: 'SUBMITTED', incharge_id: ownerId },
        })
      ).toBe(true)
    })

    it('menolak penghapusan laporan berstatus LOCKED untuk BARISTA maupun ADMIN', () => {
      expect(
        canDeleteShiftReport({
          role: 'BARISTA',
          userId: ownerId,
          report: { status: 'LOCKED', incharge_id: ownerId },
        })
      ).toBe(false)
      expect(
        canDeleteShiftReport({
          role: 'ADMIN',
          userId: adminId,
          report: { status: 'LOCKED', incharge_id: ownerId },
        })
      ).toBe(false)
    })

    it('mengembalikan false bila laporan belum ada', () => {
      expect(canDeleteShiftReport({ role: 'BARISTA', userId: ownerId, report: null })).toBe(false)
      expect(canDeleteShiftReport({ role: 'ADMIN', userId: adminId, report: null })).toBe(false)
    })
  })
})
