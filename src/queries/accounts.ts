import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ACCOUNTS_FALLBACK_ERROR,
  createAccount,
  listAccounts,
  resetAccountPin,
  setAccountActive,
  type AccountResult,
  type CreateAccountInput,
} from '@/lib/auth/accounts'
import { unwrap } from './unwrap'

export const accountKeys = {
  all: ['accounts'] as const,
  list: () => ['accounts', 'list'] as const,
}

/** Thrown by account mutations; keeps the contract `code` so forms can attach errors to a field. */
export class AccountRequestError extends Error {
  readonly code: string | null

  constructor(message: string, code: string | null) {
    super(message)
    this.name = 'AccountRequestError'
    this.code = code
  }
}

async function unwrapAccount<T>(promise: Promise<AccountResult<T>>): Promise<T> {
  const result = await promise
  if (result.error || result.data === null) {
    throw new AccountRequestError(result.error ?? ACCOUNTS_FALLBACK_ERROR, result.code)
  }
  return result.data
}

export function accountErrorCode(error: unknown): string | null {
  return error instanceof AccountRequestError ? error.code : null
}

export function useAccountsQuery() {
  return useQuery({
    queryKey: accountKeys.list(),
    queryFn: () => unwrap(listAccounts(), ACCOUNTS_FALLBACK_ERROR),
  })
}

function useInvalidateAccounts() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries({ queryKey: accountKeys.all })
}

export function useCreateAccountMutation() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: (input: CreateAccountInput) => unwrapAccount(createAccount(input)),
    onSuccess: invalidate,
  })
}

export function useResetPinMutation() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: ({ userId, pin }: { userId: string; pin: string }) => unwrapAccount(resetAccountPin(userId, pin)),
    onSuccess: invalidate,
  })
}

export function useSetAccountActiveMutation() {
  const invalidate = useInvalidateAccounts()
  return useMutation({
    mutationFn: ({ userId, isActive }: { userId: string; isActive: boolean }) =>
      unwrapAccount(setAccountActive(userId, isActive)),
    onSuccess: invalidate,
  })
}
