import { beforeEach, describe, expect, it, vi } from 'vitest'

const auth = vi.hoisted(() => ({
  getUser: vi.fn(),
  signInWithPassword: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({ supabase: { auth } }))

import { changeOwnPin, changePinSchema, isWeakPin } from './pin'

describe('changePinSchema', () => {
  const valid = { currentPin: '482916', newPin: '739204', confirmPin: '739204' }

  function firstMessage(input: unknown): string | undefined {
    const result = changePinSchema.safeParse(input)
    return result.success ? undefined : result.error.issues[0]?.message
  }

  it('menerima input valid', () => {
    expect(changePinSchema.safeParse(valid).success).toBe(true)
  })

  it('menolak konfirmasi yang tidak sama', () => {
    expect(firstMessage({ ...valid, confirmPin: '739205' })).toBe('Konfirmasi PIN tidak sama')
  })

  it('menolak PIN baru yang sama dengan PIN saat ini', () => {
    const input = { currentPin: '739204', newPin: '739204', confirmPin: '739204' }
    expect(firstMessage(input)).toBe('PIN baru harus berbeda dari PIN saat ini')
  })

  it('menolak bukan angka dan panjang salah', () => {
    expect(firstMessage({ ...valid, newPin: '73920a', confirmPin: '73920a' })).toBe('PIN harus 6 digit angka')
    expect(firstMessage({ ...valid, currentPin: '1234' })).toBe('PIN harus 6 digit angka')
    expect(firstMessage({ ...valid, newPin: '7392044', confirmPin: '7392044' })).toBe('PIN harus 6 digit angka')
  })

  it.each(['111111', '123456', '654321', '012345', '543210', '123123', '112233'])(
    'menolak PIN lemah %s',
    (weak) => {
      expect(firstMessage({ ...valid, newPin: weak, confirmPin: weak })).toBe('PIN terlalu mudah ditebak')
    }
  )

  it('tidak menganggap PIN acak sebagai lemah', () => {
    expect(isWeakPin('482916')).toBe(false)
    expect(isWeakPin('121212')).toBe(false)
  })
})

describe('changeOwnPin', () => {
  const input = { currentPin: '482916', newPin: '739204' }

  beforeEach(() => {
    vi.resetAllMocks()
    auth.getUser.mockResolvedValue({ data: { user: { email: 'budi@staff.rahardjo.app' } }, error: null })
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: null })
    auth.updateUser.mockResolvedValue({ data: {}, error: null })
    auth.signOut.mockResolvedValue({ error: null })
  })

  it('menolak PIN lama yang salah tanpa memanggil updateUser', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { status: 400, message: 'Invalid login credentials' } })
    const result = await changeOwnPin(input)
    expect(result).toEqual({ success: false, error: 'PIN lama salah' })
    expect(auth.updateUser).not.toHaveBeenCalled()
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('berhasil: updateUser lalu signOut perangkat lain, berurutan', async () => {
    const result = await changeOwnPin(input)
    expect(result).toEqual({ success: true, error: null })
    expect(auth.signInWithPassword).toHaveBeenCalledWith({ email: 'budi@staff.rahardjo.app', password: '482916' })
    expect(auth.updateUser).toHaveBeenCalledWith({ password: '739204' })
    expect(auth.signOut).toHaveBeenCalledWith({ scope: 'others' })
    expect(auth.updateUser.mock.invocationCallOrder[0]).toBeLessThan(auth.signOut.mock.invocationCallOrder[0])
  })

  it('tetap sukses dengan peringatan jika signOut perangkat lain gagal', async () => {
    auth.signOut.mockResolvedValue({ error: { message: 'boom' } })
    const result = await changeOwnPin(input)
    expect(result.success).toBe(true)
    expect(result.error).toBeNull()
    expect(result.warning).toMatch(/perangkat lain/)
  })

  it('menampilkan pesan rate limit', async () => {
    auth.signInWithPassword.mockResolvedValue({ data: {}, error: { status: 429, message: 'rate limit' } })
    const result = await changeOwnPin(input)
    expect(result).toEqual({
      success: false,
      error: 'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.',
    })
    expect(auth.updateUser).not.toHaveBeenCalled()
  })

  it('mengembalikan error generik jika updateUser gagal, tanpa memuat PIN', async () => {
    auth.updateUser.mockResolvedValue({ data: {}, error: { status: 500, message: 'db down 739204' } })
    const result = await changeOwnPin(input)
    expect(result).toEqual({ success: false, error: 'Gagal mengganti PIN. Coba lagi.' })
    expect(auth.signOut).not.toHaveBeenCalled()
  })

  it('gagal jika sesi tidak ada', async () => {
    auth.getUser.mockResolvedValue({ data: { user: null }, error: null })
    const result = await changeOwnPin(input)
    expect(result.success).toBe(false)
    expect(auth.signInWithPassword).not.toHaveBeenCalled()
  })
})
