import { describe, expect, it } from 'vitest'

import {
  isProfileRow,
  isWeakPin,
  normalizeUsername,
  parseRequest,
  sortAccounts,
  STAFF_EMAIL_DOMAIN,
  toAccount,
  usernameFromEmail,
  validateFullName,
  validatePin,
  validateRole,
  validateUsername,
  type Account,
} from './rules.ts'

const UUID = '6f1c2b3a-1d2e-4f50-8a9b-0c1d2e3f4a5b'

function account(overrides: Partial<Account>): Account {
  return {
    id: UUID,
    username: 'user',
    fullName: 'User',
    role: 'BARISTA',
    isActive: true,
    createdAt: '2026-11-01T00:00:00Z',
    lastSignInAt: null,
    ...overrides,
  }
}

describe('username rules', () => {
  it('should trim and lowercase when normalizing a username', () => {
    expect(normalizeUsername('  Budi.Santoso ')).toBe('budi.santoso')
  })

  it.each(['abc', 'a'.repeat(32), 'budi_01', 'budi-santoso', 'b.s.1'])('should accept %s when it matches the username rules', (name) => {
    expect(validateUsername(name)).toBeNull()
  })

  it.each(['ab', 'a'.repeat(33), '', 'budi santoso', 'Budi', 'budi@x', 'budí', 'budi/1'])(
    'should return validation when username is %j',
    (name) => {
      expect(validateUsername(name)?.code).toBe('validation')
      expect(validateUsername(name)?.status).toBe(422)
    },
  )
})

describe('full name rules', () => {
  it('should accept a name when it has 1 to 100 characters', () => {
    expect(validateFullName('A')).toBeNull()
    expect(validateFullName('x'.repeat(100))).toBeNull()
  })

  it('should return validation when the name is empty or over 100 characters', () => {
    expect(validateFullName('')?.code).toBe('validation')
    expect(validateFullName('x'.repeat(101))?.code).toBe('validation')
  })
})

describe('role rules', () => {
  it('should accept only ADMIN and BARISTA when validating a role', () => {
    expect(validateRole('ADMIN')).toBeNull()
    expect(validateRole('BARISTA')).toBeNull()
    expect(validateRole('admin')?.code).toBe('validation')
    expect(validateRole('OWNER')?.code).toBe('validation')
  })
})

describe('PIN rules', () => {
  it.each(['12345', '1234567', 'abcdef', '12 345', '١٢٣٤٥٦', ''])('should return validation when PIN is %j', (pin) => {
    expect(validatePin(pin)).toMatchObject({ status: 422, code: 'validation' })
  })

  it.each(['000000', '111111', '999999'])('should flag %s as weak when all digits are the same', (pin) => {
    expect(isWeakPin(pin)).toBe(true)
  })

  it.each(['012345', '123456', '234567', '456789'])('should flag %s as weak when digits ascend by one', (pin) => {
    expect(isWeakPin(pin)).toBe(true)
  })

  it.each(['987654', '876543', '654321', '543210'])('should flag %s as weak when digits descend by one', (pin) => {
    expect(isWeakPin(pin)).toBe(true)
  })

  it.each(['123123', '112233'])('should flag %s as weak when it is a listed pattern', (pin) => {
    expect(isWeakPin(pin)).toBe(true)
  })

  it('should return weak_pin with the contract message when the PIN is weak', () => {
    expect(validatePin('123456')).toEqual({ status: 422, code: 'weak_pin', message: 'PIN terlalu mudah ditebak' })
  })

  it.each(['482913', '135790', '901234', '123457', '111112'])('should accept %s when the PIN is 6 digits and not weak', (pin) => {
    expect(validatePin(pin)).toBeNull()
  })
})

describe('parseRequest', () => {
  const create = { action: 'create', username: ' Budi ', fullName: ' Budi S ', role: 'BARISTA', pin: '482913' }

  it.each([null, undefined, 'list', 42, [], [{ action: 'list' }]])('should return invalid_request when the body is %j', (body) => {
    expect(parseRequest(body)).toMatchObject({ ok: false, error: { status: 400, code: 'invalid_request' } })
  })

  it.each([{}, { action: 'delete' }, { action: 1 }])('should return invalid_request when the action is unknown in %j', (body) => {
    expect(parseRequest(body)).toMatchObject({ ok: false, error: { code: 'invalid_request' } })
  })

  it('should parse list when action is list', () => {
    expect(parseRequest({ action: 'list' })).toEqual({ ok: true, request: { action: 'list' } })
  })

  it('should normalize username and name when parsing create', () => {
    expect(parseRequest(create)).toEqual({
      ok: true,
      request: { action: 'create', username: 'budi', fullName: 'Budi S', role: 'BARISTA', pin: '482913' },
    })
  })

  it.each(['username', 'fullName', 'role', 'pin'])('should return invalid_request when create %s is not a string', (field) => {
    expect(parseRequest({ ...create, [field]: 123 })).toMatchObject({ ok: false, error: { code: 'invalid_request' } })
  })

  it.each([
    ['username', 'a!'],
    ['fullName', '   '],
    ['role', 'OWNER'],
    ['pin', '12ab56'],
  ])('should return validation when create %s breaks a rule', (field, value) => {
    expect(parseRequest({ ...create, [field]: value })).toMatchObject({
      ok: false,
      error: { status: 422, code: 'validation' },
    })
  })

  it('should return weak_pin when create uses a weak PIN', () => {
    expect(parseRequest({ ...create, pin: '654321' })).toMatchObject({ ok: false, error: { code: 'weak_pin' } })
  })

  it('should parse reset_pin and lowercase the userId when the body is valid', () => {
    expect(parseRequest({ action: 'reset_pin', userId: UUID.toUpperCase(), pin: '482913' })).toEqual({
      ok: true,
      request: { action: 'reset_pin', userId: UUID, pin: '482913' },
    })
  })

  it('should map reset_pin type errors, bad ids and weak PINs to their codes', () => {
    expect(parseRequest({ action: 'reset_pin', userId: 1, pin: '482913' })).toMatchObject({
      error: { code: 'invalid_request' },
    })
    expect(parseRequest({ action: 'reset_pin', userId: UUID, pin: 482913 })).toMatchObject({
      error: { code: 'invalid_request' },
    })
    expect(parseRequest({ action: 'reset_pin', userId: 'nope', pin: '482913' })).toMatchObject({
      error: { status: 404, code: 'not_found' },
    })
    expect(parseRequest({ action: 'reset_pin', userId: UUID, pin: '111111' })).toMatchObject({
      error: { code: 'weak_pin' },
    })
  })

  it('should parse set_active when the body is valid', () => {
    expect(parseRequest({ action: 'set_active', userId: UUID, isActive: false })).toEqual({
      ok: true,
      request: { action: 'set_active', userId: UUID, isActive: false },
    })
  })

  it('should reject set_active when isActive is not boolean or userId is bad', () => {
    expect(parseRequest({ action: 'set_active', userId: UUID, isActive: 'false' })).toMatchObject({
      error: { code: 'invalid_request' },
    })
    expect(parseRequest({ action: 'set_active', isActive: true })).toMatchObject({
      error: { code: 'invalid_request' },
    })
    expect(parseRequest({ action: 'set_active', userId: 'x', isActive: true })).toMatchObject({
      error: { code: 'not_found' },
    })
  })
})

describe('usernameFromEmail', () => {
  it('should extract a lowercase username when the email is a staff email', () => {
    expect(usernameFromEmail(`budi@${STAFF_EMAIL_DOMAIN}`)).toBe('budi')
    expect(usernameFromEmail('Budi@STAFF.RAHARDJO.APP')).toBe('budi')
  })

  it.each([null, undefined, '', `@${STAFF_EMAIL_DOMAIN}`, 'budi@gmail.com', 'budi@evilstaff.rahardjo.app.com'])(
    'should return null when the email is %j',
    (email) => {
      expect(usernameFromEmail(email)).toBeNull()
    },
  )
})

describe('toAccount', () => {
  const user = { id: UUID, email: `budi@${STAFF_EMAIL_DOMAIN}`, created_at: '2026-11-01T00:00:00Z' }
  const profile = { id: UUID, full_name: 'Budi', role: 'ADMIN', is_active: false }

  it('should map user and profile when both are valid', () => {
    expect(toAccount({ ...user, last_sign_in_at: '2026-11-02T00:00:00Z' }, profile)).toEqual({
      id: UUID,
      username: 'budi',
      fullName: 'Budi',
      role: 'ADMIN',
      isActive: false,
      createdAt: '2026-11-01T00:00:00Z',
      lastSignInAt: '2026-11-02T00:00:00Z',
    })
    expect(toAccount(user, profile)?.lastSignInAt).toBeNull()
  })

  it('should return null when the user is non-staff or the profile is mismatched or invalid', () => {
    expect(toAccount({ ...user, email: 'budi@gmail.com' }, profile)).toBeNull()
    expect(toAccount(user, { ...profile, id: 'other' })).toBeNull()
    expect(toAccount(user, { ...profile, role: 'OWNER' })).toBeNull()
  })
})

describe('isProfileRow', () => {
  it('should accept only well-formed rows', () => {
    expect(isProfileRow({ id: UUID, full_name: 'A', role: 'ADMIN', is_active: true })).toBe(true)
    expect(isProfileRow({ id: UUID, full_name: 'A', role: 'ADMIN', is_active: 'true' })).toBe(false)
    expect(isProfileRow(null)).toBe(false)
  })
})

describe('sortAccounts', () => {
  it('should put active accounts first and then sort by name in id-ID order', () => {
    const input = [
      account({ id: '1', fullName: 'Zaki', isActive: false }),
      account({ id: '2', fullName: 'budi' }),
      account({ id: '3', fullName: 'Andi', isActive: false }),
      account({ id: '4', fullName: 'Citra' }),
      account({ id: '5', fullName: 'Ádi' }),
    ]
    expect(sortAccounts(input).map((a) => a.id)).toEqual(['5', '2', '4', '3', '1'])
  })

  it('should not mutate the input when sorting', () => {
    const input = [account({ id: 'b', fullName: 'B' }), account({ id: 'a', fullName: 'A' })]
    sortAccounts(input)
    expect(input.map((a) => a.id)).toEqual(['b', 'a'])
  })

  it('should break ties by username when names are equal', () => {
    const input = [account({ id: '1', username: 'sari2', fullName: 'Sari' }), account({ id: '2', username: 'sari1', fullName: 'sari' })]
    expect(sortAccounts(input).map((a) => a.id)).toEqual(['2', '1'])
  })
})
